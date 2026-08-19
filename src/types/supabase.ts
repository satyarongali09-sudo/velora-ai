export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type GenericTable = {
  Row: Record<string, Json>;
  Insert: Record<string, Json | undefined>;
  Update: Record<string, Json | undefined>;
  Relationships: [];
};

type TaskStatus =
  "inbox" | "planned" | "in_progress" | "completed" | "cancelled";

type TaskPriority = "low" | "medium" | "high" | "critical";

type ProjectStatus = "active" | "paused" | "completed" | "archived";

type CalendarEventStatus = "confirmed" | "tentative" | "cancelled";

type ActionProposalStatus =
  "pending" | "approved" | "executed" | "cancelled" | "failed";

type FocusSessionStatus = "planned" | "active" | "completed" | "abandoned";

type HabitFrequency = "daily" | "weekly" | "custom";

type FinanceRecordType = "income" | "expense" | "transfer";

type ConnectionStatus = "active" | "paused" | "revoked" | "error";

type SubscriptionStatus = "active" | "paused" | "cancelled";

type SubscriptionBillingFrequency =
  | "weekly"
  | "monthly"
  | "quarterly"
  | "yearly"
  | "custom";

type SubscriptionSource = "manual" | "email" | "integration";

type ConnectionTable = {
  Row: {
    created_at: string;
    credential_reference: string | null;
    deleted_at: string | null;
    display_name: string;
    external_account_id: string | null;
    id: string;
    last_synced_at: string | null;
    metadata: Json;
    provider: string;
    status: ConnectionStatus;
    sync_error: string | null;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    created_at?: string;
    credential_reference?: string | null;
    deleted_at?: string | null;
    display_name: string;
    external_account_id?: string | null;
    id?: string;
    last_synced_at?: string | null;
    metadata?: Json;
    provider: string;
    status?: ConnectionStatus;
    sync_error?: string | null;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    credential_reference?: string | null;
    deleted_at?: string | null;
    display_name?: string;
    external_account_id?: string | null;
    last_synced_at?: string | null;
    metadata?: Json;
    provider?: string;
    status?: ConnectionStatus;
    sync_error?: string | null;
  };
  Relationships: [];
};

type EmailMessageTable = {
  Row: {
    attachments: Json;
    body_text: string | null;
    categories: Json;
    connection_id: string;
    created_at: string;
    deleted_at: string | null;
    id: string;
    importance: "high" | "low" | "normal";
    labels: Json;
    provider: "gmail";
    provider_message_id: string;
    provider_thread_id: string | null;
    received_at: string | null;
    recipients: Json;
    sender: string;
    snippet: string | null;
    status: "read" | "unread";
    subject: string;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    attachments?: Json;
    body_text?: string | null;
    categories?: Json;
    connection_id: string;
    created_at?: string;
    deleted_at?: string | null;
    id?: string;
    importance?: "high" | "low" | "normal";
    labels?: Json;
    provider?: "gmail";
    provider_message_id: string;
    provider_thread_id?: string | null;
    received_at?: string | null;
    recipients?: Json;
    sender?: string;
    snippet?: string | null;
    status?: "read" | "unread";
    subject?: string;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    attachments?: Json;
    body_text?: string | null;
    categories?: Json;
    deleted_at?: string | null;
    importance?: "high" | "low" | "normal";
    labels?: Json;
    provider_thread_id?: string | null;
    received_at?: string | null;
    recipients?: Json;
    sender?: string;
    snippet?: string | null;
    status?: "read" | "unread";
    subject?: string;
  };
  Relationships: [];
};

type SubscriptionTable = {
  Row: {
    billing_frequency: SubscriptionBillingFrequency;
    category: string | null;
    created_at: string;
    currency: string;
    deleted_at: string | null;
    id: string;
    next_billing_date: string | null;
    notes: string | null;
    plan: string | null;
    price: number;
    service: string;
    source: SubscriptionSource;
    source_connection_id: string | null;
    start_date: string | null;
    status: SubscriptionStatus;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    billing_frequency?: SubscriptionBillingFrequency;
    category?: string | null;
    created_at?: string;
    currency?: string;
    deleted_at?: string | null;
    id?: string;
    next_billing_date?: string | null;
    notes?: string | null;
    plan?: string | null;
    price: number;
    service: string;
    source?: SubscriptionSource;
    source_connection_id?: string | null;
    start_date?: string | null;
    status?: SubscriptionStatus;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    billing_frequency?: SubscriptionBillingFrequency;
    category?: string | null;
    currency?: string;
    deleted_at?: string | null;
    next_billing_date?: string | null;
    notes?: string | null;
    plan?: string | null;
    price?: number;
    service?: string;
    source?: SubscriptionSource;
    source_connection_id?: string | null;
    start_date?: string | null;
    status?: SubscriptionStatus;
  };
  Relationships: [];
};

type SubscriptionPriceHistoryTable = {
  Row: {
    created_at: string;
    currency: string;
    deleted_at: string | null;
    effective_on: string;
    id: string;
    price: number;
    source: SubscriptionSource;
    subscription_id: string;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    created_at?: string;
    currency: string;
    deleted_at?: string | null;
    effective_on?: string;
    id?: string;
    price: number;
    source?: SubscriptionSource;
    subscription_id: string;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    deleted_at?: string | null;
  };
  Relationships: [];
};

type HealthRecordTable = {
  Row: {
    created_at: string;
    deleted_at: string | null;
    id: string;
    metadata: Json;
    note: string | null;
    recorded_at: string;
    record_type: string;
    source: string | null;
    unit: string | null;
    updated_at: string;
    user_id: string;
    value: number | null;
  };
  Insert: {
    created_at?: string;
    deleted_at?: string | null;
    id?: string;
    metadata?: Json;
    note?: string | null;
    recorded_at?: string;
    record_type: string;
    source?: string | null;
    unit?: string | null;
    updated_at?: string;
    user_id: string;
    value?: number | null;
  };
  Update: {
    deleted_at?: string | null;
    metadata?: Json;
    note?: string | null;
    recorded_at?: string;
    record_type?: string;
    source?: string | null;
    unit?: string | null;
    value?: number | null;
  };
  Relationships: [];
};

type NoteTable = {
  Row: {
    content: string;
    created_at: string;
    deleted_at: string | null;
    id: string;
    is_pinned: boolean;
    metadata: Json;
    project_id: string | null;
    title: string;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    content?: string;
    created_at?: string;
    deleted_at?: string | null;
    id?: string;
    is_pinned?: boolean;
    metadata?: Json;
    project_id?: string | null;
    title: string;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    content?: string;
    deleted_at?: string | null;
    is_pinned?: boolean;
    metadata?: Json;
    project_id?: string | null;
    title?: string;
  };
  Relationships: [];
};

type MemoryOrigin = "user" | "ai" | "import" | "system";

type MemoryTable = {
  Row: {
    created_at: string;
    deleted_at: string | null;
    details: string | null;
    id: string;
    importance: number;
    metadata: Json;
    occurred_at: string | null;
    origin: MemoryOrigin;
    source_reference: string | null;
    summary: string;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    created_at?: string;
    deleted_at?: string | null;
    details?: string | null;
    id?: string;
    importance?: number;
    metadata?: Json;
    occurred_at?: string | null;
    origin?: MemoryOrigin;
    source_reference?: string | null;
    summary: string;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    deleted_at?: string | null;
    details?: string | null;
    importance?: number;
    metadata?: Json;
    occurred_at?: string | null;
    source_reference?: string | null;
    summary?: string;
  };
  Relationships: [];
};

type FinanceRecordTable = {
  Row: {
    amount: number;
    category: string | null;
    created_at: string;
    currency: string;
    deleted_at: string | null;
    id: string;
    metadata: Json;
    note: string | null;
    occurred_at: string;
    record_type: FinanceRecordType;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    amount: number;
    category?: string | null;
    created_at?: string;
    currency?: string;
    deleted_at?: string | null;
    id?: string;
    metadata?: Json;
    note?: string | null;
    occurred_at: string;
    record_type: FinanceRecordType;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    amount?: number;
    category?: string | null;
    currency?: string;
    deleted_at?: string | null;
    metadata?: Json;
    note?: string | null;
    occurred_at?: string;
    record_type?: FinanceRecordType;
  };
  Relationships: [];
};

type HabitTable = {
  Row: {
    color: string | null;
    created_at: string;
    deleted_at: string | null;
    description: string | null;
    frequency: HabitFrequency;
    id: string;
    name: string;
    schedule: Json;
    started_on: string;
    target_count: number;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    color?: string | null;
    created_at?: string;
    deleted_at?: string | null;
    description?: string | null;
    frequency?: HabitFrequency;
    id?: string;
    name: string;
    schedule?: Json;
    started_on?: string;
    target_count?: number;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    color?: string | null;
    deleted_at?: string | null;
    description?: string | null;
    frequency?: HabitFrequency;
    name?: string;
    schedule?: Json;
    started_on?: string;
    target_count?: number;
  };
  Relationships: [];
};

type HabitCheckinTable = {
  Row: {
    checkin_date: string;
    count: number;
    created_at: string;
    deleted_at: string | null;
    habit_id: string;
    id: string;
    note: string | null;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    checkin_date: string;
    count?: number;
    created_at?: string;
    deleted_at?: string | null;
    habit_id: string;
    id?: string;
    note?: string | null;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    checkin_date?: string;
    count?: number;
    deleted_at?: string | null;
    note?: string | null;
  };
  Relationships: [];
};

type FocusSessionTable = {
  Row: {
    completed_minutes: number;
    created_at: string;
    deleted_at: string | null;
    ended_at: string | null;
    id: string;
    intention: string | null;
    planned_minutes: number;
    started_at: string | null;
    status: FocusSessionStatus;
    task_id: string | null;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    completed_minutes?: number;
    created_at?: string;
    deleted_at?: string | null;
    ended_at?: string | null;
    id?: string;
    intention?: string | null;
    planned_minutes?: number;
    started_at?: string | null;
    status?: FocusSessionStatus;
    task_id?: string | null;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    completed_minutes?: number;
    deleted_at?: string | null;
    ended_at?: string | null;
    intention?: string | null;
    planned_minutes?: number;
    started_at?: string | null;
    status?: FocusSessionStatus;
    task_id?: string | null;
  };
  Relationships: [];
};

type CalendarEventTable = {
  Row: {
    calendar_connection_id: string | null;
    created_at: string;
    deleted_at: string | null;
    description: string | null;
    ends_at: string;
    external_event_id: string | null;
    id: string;
    is_all_day: boolean;
    is_busy: boolean;
    location: string | null;
    recurrence_rule: string | null;
    starts_at: string;
    status: CalendarEventStatus;
    timezone: string;
    title: string;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    calendar_connection_id?: string | null;
    created_at?: string;
    deleted_at?: string | null;
    description?: string | null;
    ends_at: string;
    external_event_id?: string | null;
    id?: string;
    is_all_day?: boolean;
    is_busy?: boolean;
    location?: string | null;
    recurrence_rule?: string | null;
    starts_at: string;
    status?: CalendarEventStatus;
    timezone?: string;
    title: string;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    calendar_connection_id?: string | null;
    deleted_at?: string | null;
    description?: string | null;
    ends_at?: string;
    is_all_day?: boolean;
    is_busy?: boolean;
    location?: string | null;
    recurrence_rule?: string | null;
    starts_at?: string;
    status?: CalendarEventStatus;
    timezone?: string;
    title?: string;
  };
  Relationships: [];
};

type ActionProposalTable = {
  Row: {
    action_type:
      "create_task" | "create_calendar_event" | "create_note" | "create_memory";
    approved_at: string | null;
    created_at: string;
    executed_at: string | null;
    expires_at: string;
    id: string;
    payload: Json;
    result_entity_id: string | null;
    status: ActionProposalStatus;
    summary: string;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    action_type:
      "create_task" | "create_calendar_event" | "create_note" | "create_memory";
    approved_at?: string | null;
    created_at?: string;
    executed_at?: string | null;
    expires_at?: string;
    id?: string;
    payload?: Json;
    result_entity_id?: string | null;
    status?: ActionProposalStatus;
    summary: string;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    approved_at?: string | null;
    executed_at?: string | null;
    result_entity_id?: string | null;
    status?: ActionProposalStatus;
  };
  Relationships: [];
};

type ProjectTable = {
  Row: {
    color: string | null;
    completed_at: string | null;
    created_at: string;
    deleted_at: string | null;
    description: string | null;
    icon: string | null;
    id: string;
    name: string;
    start_date: string | null;
    status: ProjectStatus;
    target_date: string | null;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    color?: string | null;
    completed_at?: string | null;
    created_at?: string;
    deleted_at?: string | null;
    description?: string | null;
    icon?: string | null;
    id?: string;
    name: string;
    start_date?: string | null;
    status?: ProjectStatus;
    target_date?: string | null;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    color?: string | null;
    completed_at?: string | null;
    deleted_at?: string | null;
    description?: string | null;
    icon?: string | null;
    name?: string;
    start_date?: string | null;
    status?: ProjectStatus;
    target_date?: string | null;
  };
  Relationships: [];
};

type TaskTable = {
  Row: {
    completed_at: string | null;
    created_at: string;
    deleted_at: string | null;
    description: string | null;
    due_at: string | null;
    estimated_minutes: number | null;
    id: string;
    parent_task_id: string | null;
    priority: TaskPriority;
    project_id: string | null;
    scheduled_end_at: string | null;
    scheduled_start_at: string | null;
    sort_order: number;
    status: TaskStatus;
    title: string;
    updated_at: string;
    user_id: string;
  };
  Insert: {
    completed_at?: string | null;
    created_at?: string;
    deleted_at?: string | null;
    description?: string | null;
    due_at?: string | null;
    estimated_minutes?: number | null;
    id?: string;
    parent_task_id?: string | null;
    priority?: TaskPriority;
    project_id?: string | null;
    scheduled_end_at?: string | null;
    scheduled_start_at?: string | null;
    sort_order?: number;
    status?: TaskStatus;
    title: string;
    updated_at?: string;
    user_id: string;
  };
  Update: {
    completed_at?: string | null;
    deleted_at?: string | null;
    description?: string | null;
    due_at?: string | null;
    estimated_minutes?: number | null;
    parent_task_id?: string | null;
    priority?: TaskPriority;
    project_id?: string | null;
    scheduled_end_at?: string | null;
    scheduled_start_at?: string | null;
    sort_order?: number;
    status?: TaskStatus;
    title?: string;
  };
  Relationships: [];
};

type LooseFunction = {
  Args: Record<string, Json>;
  Returns: Json;
};

type ActionProposalFunctions = {
  cancel_action_proposal: {
    Args: { p_proposal_id: string };
    Returns: ActionProposalTable["Row"];
  };
  claim_action_proposal: {
    Args: { p_proposal_id: string };
    Returns: ActionProposalTable["Row"];
  };
  complete_action_proposal: {
    Args: { p_proposal_id: string; p_result_entity_id: string };
    Returns: ActionProposalTable["Row"];
  };
  fail_action_proposal: {
    Args: { p_proposal_id: string };
    Returns: ActionProposalTable["Row"];
  };
  issue_action_proposal: {
    Args: {
      p_action_type: ActionProposalTable["Row"]["action_type"];
      p_payload: Json;
      p_summary: string;
    };
    Returns: ActionProposalTable["Row"];
  };
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          display_name: string;
          id: string;
          preferences: Json;
          timezone: string;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id: string;
          preferences?: Json;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          preferences?: Json;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      action_proposals: ActionProposalTable;
      calendar_events: CalendarEventTable;
      connections: ConnectionTable;
      email_messages: EmailMessageTable;
      finance_records: FinanceRecordTable;
      focus_sessions: FocusSessionTable;
      health_records: HealthRecordTable;
      habit_checkins: HabitCheckinTable;
      habits: HabitTable;
      memories: MemoryTable;
      notes: NoteTable;
      projects: ProjectTable;
      subscription_price_history: SubscriptionPriceHistoryTable;
      subscriptions: SubscriptionTable;
      tasks: TaskTable;
    } & Record<string, GenericTable>;
    Views: Record<string, never>;
    Functions: ActionProposalFunctions & Record<string, LooseFunction>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
