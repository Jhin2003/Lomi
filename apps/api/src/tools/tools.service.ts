import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { retrieveNotesWithGraphContext } from '../notes/note-graph.util';
import { AiChatMessageDto, AiTalkDto } from './dto/tools.dto';

interface OllamaChatResponse {
  model?: string;
  message?: {
    role: string;
    content: string;
  };
  error?: string;
}

interface OllamaTagsResponse {
  models?: Array<{ name: string }>;
}

@Injectable()
export class ToolsService {
  private readonly ollamaUrl: string;
  private readonly ollamaModel: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.ollamaUrl = (this.configService.get<string>('OLLAMA_URL') || 'http://ollama:11434').replace(/\/+$/, '');
    this.ollamaModel = this.configService.get<string>('OLLAMA_MODEL') || 'ministral-3:3b';
  }

  async getAiStatus() {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`${this.ollamaUrl}/api/tags`, { signal: controller.signal });
      clearTimeout(timeout);

      if (!res.ok) {
        return {
          reachable: false,
          model: this.ollamaModel,
          modelReady: false,
          message: `Ollama responded with HTTP ${res.status}`,
        };
      }

      const data = (await res.json()) as OllamaTagsResponse;
      const models = (data.models || []).map((m) => m.name);
      const modelReady = models.some(
        (m) => m === this.ollamaModel || m.startsWith(`${this.ollamaModel}:`),
      );

      return {
        reachable: true,
        model: this.ollamaModel,
        modelReady,
        availableModels: models,
        message: modelReady
          ? `Connected to ${this.ollamaModel}`
          : `Model "${this.ollamaModel}" is not downloaded yet. Run: docker compose exec ollama ollama pull ${this.ollamaModel}`,
      };
    } catch {
      return {
        reachable: false,
        model: this.ollamaModel,
        modelReady: false,
        message: `Ollama is unreachable at ${this.ollamaUrl}. Ensure the ollama container is running.`,
      };
    }
  }

  async aiTalk(userId: string, dto: AiTalkDto) {
    const useNotes = Boolean(dto.useNotes);
    const includeGraphContext = useNotes && Boolean(dto.includeGraphContext);

    let outgoingMessages: AiChatMessageDto[] = [...dto.messages];
    let ragPayload:
      | {
          enabled: boolean;
          graphEnabled: boolean;
          seedNotes: ReturnType<typeof retrieveNotesWithGraphContext>['seedNotes'];
          graphNotes: ReturnType<typeof retrieveNotesWithGraphContext>['graphNotes'];
          relationships: ReturnType<typeof retrieveNotesWithGraphContext>['relationships'];
          citedNoteIds: string[];
        }
      | undefined;

    if (useNotes) {
      const lastUserMessage = [...dto.messages].reverse().find((m) => m.role === 'user');
      const query = lastUserMessage?.content ?? '';
      const userNotes = await this.prisma.note.findMany({
        where: { userId },
        orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
      });

      const retrieval = retrieveNotesWithGraphContext(userNotes, query, {
        includeGraphContext,
        maxSeedNotes: 4,
        maxHops: 2,
        charBudget: 6200,
      });

      ragPayload = {
        enabled: true,
        graphEnabled: includeGraphContext,
        seedNotes: retrieval.seedNotes,
        graphNotes: retrieval.graphNotes,
        relationships: retrieval.relationships,
        citedNoteIds: [],
      };

      if (retrieval.contextBlock) {
        const systemPrompt = [
          'You are Lomi AI, the user\'s private Personal OS assistant.',
          'The user has enabled Notes Context' +
            (includeGraphContext ? ' with Mind Graph relationship expansion.' : '.'),
          'Prioritize the retrieved personal notes below when answering.',
          'Whenever you draw from a note, cite it inline using exact square brackets with its title, like [Note Title].',
          'If the notes do not fully answer the question, state what is in the notes and clearly distinguish any general advice.',
          '',
          retrieval.contextBlock,
        ].join('\n');

        outgoingMessages = [
          { role: 'system', content: systemPrompt },
          ...dto.messages.filter((m) => m.role !== 'system'),
        ];
      }
    }

    let response: Response;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 120000);

      response = await fetch(`${this.ollamaUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.ollamaModel,
          messages: outgoingMessages,
          stream: false,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      throw new ServiceUnavailableException(
        isTimeout
          ? `Ollama request timed out while waiting for "${this.ollamaModel}". It may still be loading.`
          : `Unable to reach Ollama at ${this.ollamaUrl}. Make sure the ollama service is running.`,
      );
    }

    let data: OllamaChatResponse | null = null;
    try {
      data = (await response.json()) as OllamaChatResponse;
    } catch {
      data = null;
    }

    if (!response.ok) {
      const detail = data?.error || `HTTP ${response.status}`;
      if (response.status === 404 || detail.toLowerCase().includes('not found')) {
        throw new ServiceUnavailableException(
          `Model "${this.ollamaModel}" is not pulled yet in Ollama. Run: docker compose exec ollama ollama pull ${this.ollamaModel}`,
        );
      }
      throw new BadGatewayException(`Ollama error: ${detail}`);
    }

    const content = data?.message?.content;
    if (!content) {
      throw new BadGatewayException('Ollama returned an empty response');
    }

    // Detect which retrieved notes were cited inline via [Note Title]
    if (ragPayload) {
      const allContextNotes = [...ragPayload.seedNotes, ...ragPayload.graphNotes];
      const lowerContent = content.toLowerCase();
      ragPayload.citedNoteIds = allContextNotes
        .filter(
          (n) =>
            lowerContent.includes(`[${n.title.toLowerCase()}]`) ||
            lowerContent.includes(n.title.toLowerCase()),
        )
        .map((n) => n.id);
    }

    return {
      model: data?.model || this.ollamaModel,
      message: {
        role: 'assistant' as const,
        content,
      },
      ragContext: ragPayload,
    };
  }
}
