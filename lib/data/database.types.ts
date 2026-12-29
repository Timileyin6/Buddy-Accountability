
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "ai_conversations": {
                  Row: {
                    "created_at": string,"id": string,"title": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"title"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"title"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_conversations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_messages": {
                  Row: {
                    "content": string,"conversation_id": string,"created_at": string,"id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"conversation_id": string,"created_at"?: string,"id"?: string,"role": string,"user_id": string
                  }
                  Update: {
                    "content"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "ai_conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_messages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_proposals": {
                  Row: {
                    "before": Json | null,"changes": NonNullable<Json>,"created_at": string,"decided_at": string | null,"id": string,"message_id": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "before"?: Json | null,"changes": NonNullable<Json>,"created_at"?: string,"decided_at"?: string | null,"id"?: string,"message_id"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "before"?: Json | null,"changes"?: NonNullable<Json>,"created_at"?: string,"decided_at"?: string | null,"id"?: string,"message_id"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_proposals_message_id_fkey"
      columns: ["message_id"]
isOneToOne: false
      referencedRelation: "ai_messages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_proposals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_usage": {
                  Row: {
                    "day": string,"messages": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"messages"?: number,"user_id": string
                  }
                  Update: {
                    "day"?: string,"messages"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_usage_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "color": string,"created_at": string,"id": string,"name": string,"position": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color": string,"created_at"?: string,"id"?: string,"name": string,"position"?: number,"user_id": string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"id"?: string,"name"?: string,"position"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"focus_sessions": {
                  Row: {
                    "ended_at": string | null,"focused_seconds": number,"id": string,"kind": string,"occurrence_date": string | null,"paused_at": string | null,"planned_seconds": number,"started_at": string,"task_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ended_at"?: string | null,"focused_seconds"?: number,"id"?: string,"kind"?: string,"occurrence_date"?: string | null,"paused_at"?: string | null,"planned_seconds": number,"started_at"?: string,"task_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "ended_at"?: string | null,"focused_seconds"?: number,"id"?: string,"kind"?: string,"occurrence_date"?: string | null,"paused_at"?: string | null,"planned_seconds"?: number,"started_at"?: string,"task_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "focus_sessions_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "focus_sessions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"goal_progress": {
                  Row: {
                    "count": number,"goal_id": string,"user_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"goal_id": string,"user_id": string,"week_start": string
                  }
                  Update: {
                    "count"?: number,"goal_id"?: string,"user_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_progress_goal_id_fkey"
      columns: ["goal_id"]
isOneToOne: false
      referencedRelation: "shared_goals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goal_progress_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"code": string,"created_at": string,"expires_at": string,"inviter_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"code": string,"created_at"?: string,"expires_at"?: string,"inviter_id": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"code"?: string,"created_at"?: string,"expires_at"?: string,"inviter_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_accepted_by_fkey"
      columns: ["accepted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_inviter_id_fkey"
      columns: ["inviter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "acted_at": string | null,"created_at": string,"id": string,"payload": NonNullable<Json>,"pushed_at": string | null,"read_at": string | null,"snoozed_until": string | null,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acted_at"?: string | null,"created_at"?: string,"id"?: string,"payload"?: NonNullable<Json>,"pushed_at"?: string | null,"read_at"?: string | null,"snoozed_until"?: string | null,"type": string,"user_id": string
                  }
                  Update: {
                    "acted_at"?: string | null,"created_at"?: string,"id"?: string,"payload"?: NonNullable<Json>,"pushed_at"?: string | null,"read_at"?: string | null,"snoozed_until"?: string | null,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"partnership_settings": {
                  Row: {
                    "partnership_id": string,"share_level": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "partnership_id": string,"share_level": string,"user_id": string
                  }
                  Update: {
                    "partnership_id"?: string,"share_level"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "partnership_settings_partnership_id_fkey"
      columns: ["partnership_id"]
isOneToOne: false
      referencedRelation: "partnerships"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partnership_settings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"partnerships": {
                  Row: {
                    "created_at": string,"id": string,"user_a": string,"user_b": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"user_a": string,"user_b": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"user_a"?: string,"user_b"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "partnerships_user_a_fkey"
      columns: ["user_a"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partnerships_user_b_fkey"
      columns: ["user_b"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "ai_learning": boolean,"auto_buffer": boolean,"avatar_color": string,"avatar_url": string | null,"best_streak": number,"created_at": string,"default_reminder_minutes": number,"default_task_minutes": number,"email": string | null,"id": string,"location": string | null,"name": string,"notify_friend_activity": boolean,"notify_morning_summary": boolean,"notify_reminders": boolean,"notify_streak_alerts": boolean,"notify_weekly_summary": boolean,"onboarded_at": string | null,"share_level": string,"timezone": string,"week_start": string,"work_end": string,"work_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_learning"?: boolean,"auto_buffer"?: boolean,"avatar_color"?: string,"avatar_url"?: string | null,"best_streak"?: number,"created_at"?: string,"default_reminder_minutes"?: number,"default_task_minutes"?: number,"email"?: string | null,"id": string,"location"?: string | null,"name"?: string,"notify_friend_activity"?: boolean,"notify_morning_summary"?: boolean,"notify_reminders"?: boolean,"notify_streak_alerts"?: boolean,"notify_weekly_summary"?: boolean,"onboarded_at"?: string | null,"share_level"?: string,"timezone"?: string,"week_start"?: string,"work_end"?: string,"work_start"?: string
                  }
                  Update: {
                    "ai_learning"?: boolean,"auto_buffer"?: boolean,"avatar_color"?: string,"avatar_url"?: string | null,"best_streak"?: number,"created_at"?: string,"default_reminder_minutes"?: number,"default_task_minutes"?: number,"email"?: string | null,"id"?: string,"location"?: string | null,"name"?: string,"notify_friend_activity"?: boolean,"notify_morning_summary"?: boolean,"notify_reminders"?: boolean,"notify_streak_alerts"?: boolean,"notify_weekly_summary"?: boolean,"onboarded_at"?: string | null,"share_level"?: string,"timezone"?: string,"week_start"?: string,"work_end"?: string,"work_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "created_at": string,"endpoint": string,"id": string,"keys": NonNullable<Json>,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"endpoint": string,"id"?: string,"keys": NonNullable<Json>,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"endpoint"?: string,"id"?: string,"keys"?: NonNullable<Json>,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reactions": {
                  Row: {
                    "created_at": string,"from_user": string,"id": string,"kind": string,"task_id": string | null,"to_user": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"from_user": string,"id"?: string,"kind": string,"task_id"?: string | null,"to_user": string
                  }
                  Update: {
                    "created_at"?: string,"from_user"?: string,"id"?: string,"kind"?: string,"task_id"?: string | null,"to_user"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reactions_from_user_fkey"
      columns: ["from_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reactions_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reactions_to_user_fkey"
      columns: ["to_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reminder_log": {
                  Row: {
                    "id": string,"kind": string,"occurrence_date": string,"sent_at": string,"task_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"kind": string,"occurrence_date": string,"sent_at"?: string,"task_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "id"?: string,"kind"?: string,"occurrence_date"?: string,"sent_at"?: string,"task_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminder_log_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminder_log_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"shared_goals": {
                  Row: {
                    "created_at": string,"id": string,"partnership_id": string,"target_count": number,"title": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"partnership_id": string,"target_count": number,"title": string,"week_start": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"partnership_id"?: string,"target_count"?: number,"title"?: string,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shared_goals_partnership_id_fkey"
      columns: ["partnership_id"]
isOneToOne: true
      referencedRelation: "partnerships"
      referencedColumns: ["id"]
    }
                  ]
                },"task_exceptions": {
                  Row: {
                    "completed_at": string | null,"moved_end": string | null,"moved_start": string | null,"occurrence_date": string,"status": string,"task_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"moved_end"?: string | null,"moved_start"?: string | null,"occurrence_date": string,"status"?: string,"task_id": string
                  }
                  Update: {
                    "completed_at"?: string | null,"moved_end"?: string | null,"moved_start"?: string | null,"occurrence_date"?: string,"status"?: string,"task_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_exceptions_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"task_steps": {
                  Row: {
                    "done": boolean,"id": string,"label": string,"position": number,"task_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "done"?: boolean,"id"?: string,"label": string,"position"?: number,"task_id": string
                  }
                  Update: {
                    "done"?: boolean,"id"?: string,"label"?: string,"position"?: number,"task_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_steps_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "category_id": string | null,"completed_at": string | null,"created_at": string,"end_at": string,"id": string,"is_private": boolean,"notes": string,"reminder_minutes": number | null,"repeat_days": (number)[] | null,"repeat_freq": string,"repeat_interval": number,"repeat_until": string | null,"start_at": string,"status": string,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"end_at": string,"id"?: string,"is_private"?: boolean,"notes"?: string,"reminder_minutes"?: number | null,"repeat_days"?: (number)[] | null,"repeat_freq"?: string,"repeat_interval"?: number,"repeat_until"?: string | null,"start_at": string,"status"?: string,"title": string,"user_id": string
                  }
                  Update: {
                    "category_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"end_at"?: string,"id"?: string,"is_private"?: boolean,"notes"?: string,"reminder_minutes"?: number | null,"repeat_days"?: (number)[] | null,"repeat_freq"?: string,"repeat_interval"?: number,"repeat_until"?: string | null,"start_at"?: string,"status"?: string,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_category_id_user_id_fkey"
      columns: ["category_id","user_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "tasks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invite":
{ Args: { "invite_code": string,"share": string }; Returns: string
                           },
"bump_shared_goal":
{ Args: { "delta": number,"partner_id": string }; Returns: number
                           },
"delete_shared_goal":
{ Args: { "partner_id": string }; Returns: undefined
                           },
"expand_tasks":
{ Args: { "from_ts": string,"owner": string,"to_ts": string }; Returns: {
              "end_at": string,"occurrence_date": string,"start_at": string,"status": string,"task_id": string
            }[]
                           },
"get_invite":
{ Args: { "invite_code": string }; Returns: {
              "inviter_color": string,"inviter_id": string,"inviter_name": string,"state": string
            }[]
                           },
"get_my_invite":
{ Args: Record<PropertyKey, never>; Returns: {
              "code": string,"expires_at": string
            }[]
                           },
"get_partner_activity":
{ Args: Record<PropertyKey, never>; Returns: {
              "at": string,"kind": string,"partner_color": string,"partner_id": string,"partner_name": string,"task_title": string
            }[]
                           },
"get_partner_day":
{ Args: { "day": string,"partner_id": string }; Returns: {
              "category_name": string,"color": string,"end_at": string,"occurrence_date": string,"start_at": string,"status": string,"task_id": string,"title": string
            }[]
                           },
"get_partner_list":
{ Args: Record<PropertyKey, never>; Returns: {
              "avatar_color": string,"cheered_today": boolean,"goal_mine": number,"goal_target": number,"goal_theirs": number,"goal_title": string,"my_level": string,"name": string,"nudged_today": boolean,"partner_id": string,"since": string,"streak": number,"their_level": string,"today": string
            }[]
                           },
"get_partner_week":
{ Args: { "partner_id": string,"week_start": string }; Returns: {
              "category_name": string,"color": string,"end_at": string,"occurrence_date": string,"start_at": string,"status": string,"task_id": string,"title": string
            }[]
                           },
"is_palette_color":
{ Args: { "c": string }; Returns: boolean
                           },
"is_valid_timezone":
{ Args: { "tz": string }; Returns: boolean
                           },
"keep_ai_proposal":
{ Args: { "p_id": string,"p_user": string }; Returns: string
                           },
"my_streak":
{ Args: Record<PropertyKey, never>; Returns: {
              "best": number,"current": number
            }[]
                           },
"return_ai_message":
{ Args: { "p_user": string }; Returns: undefined
                           },
"save_ai_reply":
{ Args: { "p_changes"?: Json,"p_message": string,"p_reply": string,"p_user": string }; Returns: {
              "message_id": string,"proposal_id": string,"reply_id": string
            }[]
                           },
"send_reaction":
{ Args: { "about_task"?: string,"kind": string,"partner_id": string }; Returns: undefined
                           },
"set_shared_goal":
{ Args: { "goal_title": string,"partner_id": string,"target": number }; Returns: undefined
                           },
"take_ai_message":
{ Args: { "p_limit": number,"p_user": string }; Returns: boolean
                           },
"take_pushes":
{ Args: Record<PropertyKey, never>; Returns: {
              "auth": string,"body": string,"endpoint": string,"notification_id": string,"p256dh": string,"url": string
            }[]
                           },
"task_occurs_on":
{ Args: { "d": string,"days": (number)[],"first_date": string,"freq": string,"intv": number,"until": string }; Returns: boolean
                           },
"undo_ai_proposal":
{ Args: { "p_id": string,"p_user": string }; Returns: number
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
