import type { SupabaseClient } from "@supabase/supabase-js";

import type { ActionProposal } from "@/features/action-proposals/schemas";
import type { DomainActionExecutor } from "@/server/action-proposals/action-proposal-core";
import { CalendarService } from "@/server/services/calendar-service";
import { KnowledgeService } from "@/server/services/knowledge-service";
import { MemoryService } from "@/server/services/memory-service";
import { TaskService } from "@/server/services/task-service";
import type { Database } from "@/types/supabase";

export class VeloraActionProposalExecutor implements DomainActionExecutor {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async execute(proposal: ActionProposal): Promise<{ resultEntityId: string }> {
    switch (proposal.actionType) {
      case "create_task": {
        const task = await new TaskService(this.client).createTask(
          proposal.payload,
        );
        return { resultEntityId: task.id };
      }
      case "create_calendar_event": {
        const event = await new CalendarService(this.client).createEvent(
          proposal.payload,
        );
        return { resultEntityId: event.id };
      }
      case "create_note": {
        const note = await new KnowledgeService(this.client).createNote(
          proposal.payload,
        );
        return { resultEntityId: note.id };
      }
      case "create_memory": {
        const memory = await new MemoryService(this.client).createMemory(
          proposal.payload,
        );
        return { resultEntityId: memory.id };
      }
    }
  }
}
