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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          detail: NonNullable<Json>
          id: number
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: never
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      animal_health: {
        Row: {
          additional_notes: string | null
          allergies: string | null
          animal_id: string
          current_medication: string | null
          disabilities: string | null
          diseases: string | null
          forbidden_foods: string | null
          handling_instructions: string | null
          health_updated_at: string
          hearing_issues: string | null
          is_current: boolean
          medication_dosage: string | null
          mobility_issues: string | null
          special_care: string | null
          species_details: NonNullable<Json>
          vision_issues: string | null
        }
        ComputedFields: never
        Insert: {
          additional_notes?: string | null
          allergies?: string | null
          animal_id: string
          current_medication?: string | null
          disabilities?: string | null
          diseases?: string | null
          forbidden_foods?: string | null
          handling_instructions?: string | null
          health_updated_at?: string
          hearing_issues?: string | null
          is_current?: boolean
          medication_dosage?: string | null
          mobility_issues?: string | null
          special_care?: string | null
          species_details?: NonNullable<Json>
          vision_issues?: string | null
        }
        Update: {
          additional_notes?: string | null
          allergies?: string | null
          animal_id?: string
          current_medication?: string | null
          disabilities?: string | null
          diseases?: string | null
          forbidden_foods?: string | null
          handling_instructions?: string | null
          health_updated_at?: string
          hearing_issues?: string | null
          is_current?: boolean
          medication_dosage?: string | null
          mobility_issues?: string | null
          special_care?: string | null
          species_details?: NonNullable<Json>
          vision_issues?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "animal_health_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: true
            referencedRelation: "animals"
            referencedColumns: ["id"]
          },
        ]
      }
      animal_photos: {
        Row: {
          animal_id: string
          created_at: string
          id: string
          is_primary: boolean
          sort_order: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          created_at?: string
          id?: string
          is_primary?: boolean
          sort_order?: number
          storage_path: string
        }
        Update: {
          animal_id?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "animal_photos_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: false
            referencedRelation: "animals"
            referencedColumns: ["id"]
          },
        ]
      }
      animal_public_phones: {
        Row: {
          animal_id: string
          owner_id: string
          phone_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          owner_id?: string
          phone_id: string
          sort_order?: number
        }
        Update: {
          animal_id?: string
          owner_id?: string
          phone_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "animal_public_phones_animal_id_owner_id_fkey"
            columns: ["animal_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "animals"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "animal_public_phones_phone_id_owner_id_fkey"
            columns: ["phone_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "contact_phones"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      animal_status_history: {
        Row: {
          animal_id: string
          changed_at: string
          changed_by: string | null
          id: number
          new_status: Database["public"]["Enums"]["animal_status"]
          old_status: Database["public"]["Enums"]["animal_status"] | null
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          changed_at?: string
          changed_by?: string | null
          id?: never
          new_status: Database["public"]["Enums"]["animal_status"]
          old_status?: Database["public"]["Enums"]["animal_status"] | null
        }
        Update: {
          animal_id?: string
          changed_at?: string
          changed_by?: string | null
          id?: never
          new_status?: Database["public"]["Enums"]["animal_status"]
          old_status?: Database["public"]["Enums"]["animal_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "animal_status_history_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: false
            referencedRelation: "animals"
            referencedColumns: ["id"]
          },
        ]
      }
      animals: {
        Row: {
          approx_age_months: number | null
          approx_weight_kg: number | null
          birth_date: string | null
          breed: string | null
          color: string | null
          created_at: string
          distinguishing_marks: string | null
          id: string
          microchip_number: string | null
          name: string
          owner_id: string
          physical_traits: string | null
          sex: Database["public"]["Enums"]["animal_sex"]
          size: Database["public"]["Enums"]["animal_size"] | null
          species_id: number
          status: Database["public"]["Enums"]["animal_status"]
          status_changed_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approx_age_months?: number | null
          approx_weight_kg?: number | null
          birth_date?: string | null
          breed?: string | null
          color?: string | null
          created_at?: string
          distinguishing_marks?: string | null
          id?: string
          microchip_number?: string | null
          name: string
          owner_id?: string
          physical_traits?: string | null
          sex?: Database["public"]["Enums"]["animal_sex"]
          size?: Database["public"]["Enums"]["animal_size"] | null
          species_id: number
          status?: Database["public"]["Enums"]["animal_status"]
          status_changed_at?: string
          updated_at?: string
        }
        Update: {
          approx_age_months?: number | null
          approx_weight_kg?: number | null
          birth_date?: string | null
          breed?: string | null
          color?: string | null
          created_at?: string
          distinguishing_marks?: string | null
          id?: string
          microchip_number?: string | null
          name?: string
          owner_id?: string
          physical_traits?: string | null
          sex?: Database["public"]["Enums"]["animal_sex"]
          size?: Database["public"]["Enums"]["animal_size"] | null
          species_id?: number
          status?: Database["public"]["Enums"]["animal_status"]
          status_changed_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "animals_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "animals_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      contact_phones: {
        Row: {
          created_at: string
          id: string
          is_whatsapp: boolean
          kind: Database["public"]["Enums"]["phone_kind"]
          label: string | null
          phone_e164: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_whatsapp?: boolean
          kind?: Database["public"]["Enums"]["phone_kind"]
          label?: string | null
          phone_e164: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_whatsapp?: boolean
          kind?: Database["public"]["Enums"]["phone_kind"]
          label?: string | null
          phone_e164?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_phones_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      error_logs: {
        Row: {
          context: NonNullable<Json>
          id: number
          message: string
          occurred_at: string
          source: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          context?: NonNullable<Json>
          id?: never
          message: string
          occurred_at?: string
          source: string
          user_id?: string | null
        }
        Update: {
          context?: NonNullable<Json>
          id?: never
          message?: string
          occurred_at?: string
          source?: string
          user_id?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          email_sent_at: string | null
          id: string
          payload: NonNullable<Json>
          read_at: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_sent_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          read_at?: string | null
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          email_sent_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          read_at?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: Database["public"]["Enums"]["account_status"]
          created_at: string
          full_name: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_status?: Database["public"]["Enums"]["account_status"]
          created_at?: string
          full_name: string
          id: string
          updated_at?: string
        }
        Update: {
          account_status?: Database["public"]["Enums"]["account_status"]
          created_at?: string
          full_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      qr_identifiers: {
        Row: {
          animal_id: string
          created_at: string
          id: string
          public_code: string
          replaced_at: string | null
          replaced_by: string | null
          status: Database["public"]["Enums"]["qr_status"]
          status_reason: string | null
          suspended_at: string | null
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          created_at?: string
          id?: string
          public_code?: string
          replaced_at?: string | null
          replaced_by?: string | null
          status?: Database["public"]["Enums"]["qr_status"]
          status_reason?: string | null
          suspended_at?: string | null
        }
        Update: {
          animal_id?: string
          created_at?: string
          id?: string
          public_code?: string
          replaced_at?: string | null
          replaced_by?: string | null
          status?: Database["public"]["Enums"]["qr_status"]
          status_reason?: string | null
          suspended_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "qr_identifiers_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: false
            referencedRelation: "animals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qr_identifiers_replaced_by_fkey"
            columns: ["replaced_by"]
            isOneToOne: false
            referencedRelation: "qr_identifiers"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          bucket: string
          hash: string
          hits: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          hash: string
          hits?: number
          window_start: string
        }
        Update: {
          bucket?: string
          hash?: string
          hits?: number
          window_start?: string
        }
        Relationships: []
      }
      scan_events: {
        Row: {
          abuse_hash: string | null
          animal_id: string
          device_kind: string | null
          id: number
          qr_id: string
          scanned_at: string
        }
        ComputedFields: never
        Insert: {
          abuse_hash?: string | null
          animal_id: string
          device_kind?: string | null
          id?: never
          qr_id: string
          scanned_at?: string
        }
        Update: {
          abuse_hash?: string | null
          animal_id?: string
          device_kind?: string | null
          id?: never
          qr_id?: string
          scanned_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scan_events_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: false
            referencedRelation: "animals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scan_events_qr_id_fkey"
            columns: ["qr_id"]
            isOneToOne: false
            referencedRelation: "qr_identifiers"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_locations: {
        Row: {
          abuse_hash: string | null
          accuracy_m: number | null
          animal_id: string
          id: string
          kind: Database["public"]["Enums"]["location_kind"]
          latitude: number | null
          longitude: number | null
          manual_text: string | null
          qr_id: string | null
          read_at: string | null
          shared_at: string
        }
        ComputedFields: never
        Insert: {
          abuse_hash?: string | null
          accuracy_m?: number | null
          animal_id: string
          id?: string
          kind: Database["public"]["Enums"]["location_kind"]
          latitude?: number | null
          longitude?: number | null
          manual_text?: string | null
          qr_id?: string | null
          read_at?: string | null
          shared_at?: string
        }
        Update: {
          abuse_hash?: string | null
          accuracy_m?: number | null
          animal_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["location_kind"]
          latitude?: number | null
          longitude?: number | null
          manual_text?: string | null
          qr_id?: string | null
          read_at?: string | null
          shared_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_locations_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: false
            referencedRelation: "animals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_locations_qr_id_fkey"
            columns: ["qr_id"]
            isOneToOne: false
            referencedRelation: "qr_identifiers"
            referencedColumns: ["id"]
          },
        ]
      }
      species: {
        Row: {
          id: number
          name_es: string
          slug: string
          sort_order: number
          species_group: Database["public"]["Enums"]["species_group"]
        }
        ComputedFields: never
        Insert: {
          id?: never
          name_es: string
          slug: string
          sort_order?: number
          species_group: Database["public"]["Enums"]["species_group"]
        }
        Update: {
          id?: never
          name_es?: string
          slug?: string
          sort_order?: number
          species_group?: Database["public"]["Enums"]["species_group"]
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          admin_note: string | null
          created_at: string
          id: string
          message: string
          status: Database["public"]["Enums"]["ticket_status"]
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          id?: string
          message: string
          status?: Database["public"]["Enums"]["ticket_status"]
          subject: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          id?: string
          message?: string
          status?: Database["public"]["Enums"]["ticket_status"]
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_is_active: { Args: Record<PropertyKey, never>; Returns: boolean }
      generate_public_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_public_profile: {
        Args: { p_abuse_hash: string; p_code: string; p_device_kind: string }
        Returns: Json
      }
      get_setting_int: {
        Args: { p_default: number; p_key: string }
        Returns: number
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      owns_animal: { Args: { p_animal_id: string }; Returns: boolean }
      purge_expired_data: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      rate_limit_count: {
        Args: { p_bucket: string; p_hash: string; p_window_seconds: number }
        Returns: number
      }
      rate_limit_hit: {
        Args: {
          p_bucket: string
          p_hash: string
          p_max: number
          p_window_seconds: number
        }
        Returns: boolean
      }
      replace_my_qr: {
        Args: { p_animal_id: string; p_reason?: string }
        Returns: string
      }
      submit_shared_location: {
        Args: {
          p_abuse_hash: string
          p_accuracy: number
          p_code: string
          p_kind: Database["public"]["Enums"]["location_kind"]
          p_lat: number
          p_lng: number
          p_text: string
        }
        Returns: Json
      }
    }
    Enums: {
      account_status: "active" | "suspended"
      animal_sex: "male" | "female" | "unknown"
      animal_size: "very_small" | "small" | "medium" | "large" | "very_large"
      animal_status: "active" | "lost" | "found" | "deceased"
      app_role: "admin"
      location_kind: "gps" | "manual"
      phone_kind: "primary" | "alternate"
      qr_status: "active" | "suspended" | "replaced"
      species_group: "mammal" | "bird" | "reptile" | "amphibian" | "other"
      ticket_status: "open" | "in_progress" | "closed"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      account_status: ["active", "suspended"],
      animal_sex: ["male", "female", "unknown"],
      animal_size: ["very_small", "small", "medium", "large", "very_large"],
      animal_status: ["active", "lost", "found", "deceased"],
      app_role: ["admin"],
      location_kind: ["gps", "manual"],
      phone_kind: ["primary", "alternate"],
      qr_status: ["active", "suspended", "replaced"],
      species_group: ["mammal", "bird", "reptile", "amphibian", "other"],
      ticket_status: ["open", "in_progress", "closed"],
    },
  },
} as const
