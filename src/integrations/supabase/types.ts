export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      flex_messages: {
        Row: {
          created_at: string
          display_name: string
          flex_card: Json | null
          id: string
          message: string | null
          wallet_address: string | null
        }
        Insert: {
          created_at?: string
          display_name: string
          flex_card?: Json | null
          id?: string
          message?: string | null
          wallet_address?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string
          flex_card?: Json | null
          id?: string
          message?: string | null
          wallet_address?: string | null
        }
        Relationships: []
      }
      kol_wallets: {
        Row: {
          created_at: string
          id: string
          name: string
          total_fees_sol: number
          wallet: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          total_fees_sol?: number
          wallet: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          total_fees_sol?: number
          wallet?: string
        }
        Relationships: []
      }
      scan_metrics: {
        Row: {
          cache_hit: boolean
          created_at: string
          id: string
          incremental: boolean
          new_transactions: number
          rpc_calls: number
          scan_range: string
          strategy: string
          total_time_ms: number
          transactions_processed: number
          wallet: string
        }
        Insert: {
          cache_hit?: boolean
          created_at?: string
          id?: string
          incremental?: boolean
          new_transactions?: number
          rpc_calls?: number
          scan_range?: string
          strategy?: string
          total_time_ms?: number
          transactions_processed?: number
          wallet: string
        }
        Update: {
          cache_hit?: boolean
          created_at?: string
          id?: string
          incremental?: boolean
          new_transactions?: number
          rpc_calls?: number
          scan_range?: string
          strategy?: string
          total_time_ms?: number
          transactions_processed?: number
          wallet?: string
        }
        Relationships: []
      }
      wallet_fee_totals: {
        Row: {
          id: string
          most_used_program: string | null
          peak_fee_sol: number
          program_breakdown: Json | null
          scan_range: string
          scanned_at: string
          total_failed_fees_sol: number
          total_fees_sol: number
          total_priority_fees_sol: number
          total_successful_fees_sol: number
          total_trading_fees_sol: number
          total_trading_tx: number
          total_tx: number
          wallet: string
        }
        Insert: {
          id?: string
          most_used_program?: string | null
          peak_fee_sol?: number
          program_breakdown?: Json | null
          scan_range?: string
          scanned_at?: string
          total_failed_fees_sol?: number
          total_fees_sol?: number
          total_priority_fees_sol?: number
          total_successful_fees_sol?: number
          total_trading_fees_sol?: number
          total_trading_tx?: number
          total_tx?: number
          wallet: string
        }
        Update: {
          id?: string
          most_used_program?: string | null
          peak_fee_sol?: number
          program_breakdown?: Json | null
          scan_range?: string
          scanned_at?: string
          total_failed_fees_sol?: number
          total_fees_sol?: number
          total_priority_fees_sol?: number
          total_successful_fees_sol?: number
          total_trading_fees_sol?: number
          total_trading_tx?: number
          total_tx?: number
          wallet?: string
        }
        Relationships: []
      }
      wallet_scans: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          last_scanned_slot: number | null
          last_signature: string | null
          processed_signatures: number
          progress: number
          scan_range: string
          status: string
          total_signatures: number
          wallet: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          last_scanned_slot?: number | null
          last_signature?: string | null
          processed_signatures?: number
          progress?: number
          scan_range?: string
          status?: string
          total_signatures?: number
          wallet: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          last_scanned_slot?: number | null
          last_signature?: string | null
          processed_signatures?: number
          progress?: number
          scan_range?: string
          status?: string
          total_signatures?: number
          wallet?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
