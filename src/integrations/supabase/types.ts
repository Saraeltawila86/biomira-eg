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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      account_deletions: {
        Row: {
          completed_at: string | null
          id: string
          purge_after: string
          requested_at: string
          status: string
          user_hash: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          id?: string
          purge_after?: string
          requested_at?: string
          status?: string
          user_hash?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          id?: string
          purge_after?: string
          requested_at?: string
          status?: string
          user_hash?: string | null
          user_id?: string
        }
        Relationships: []
      }
      admin_accounts: {
        Row: {
          created_by: string | null
          created_by_id: string | null
          created_date: string
          email: string
          id: string
          note: string | null
          role: string
          status: string
          updated_date: string
        }
        ComputedFields: never
        Insert: {
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          email: string
          id?: string
          note?: string | null
          role?: string
          status?: string
          updated_date?: string
        }
        Update: {
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          email?: string
          id?: string
          note?: string | null
          role?: string
          status?: string
          updated_date?: string
        }
        Relationships: []
      }
      ai_processing_log: {
        Row: {
          created_at: string
          feature: string
          id: number
          input_tokens: number | null
          model: string
          output_tokens: number | null
          provider: string
          total_tokens: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature: string
          id?: number
          input_tokens?: number | null
          model: string
          output_tokens?: number | null
          provider: string
          total_tokens?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          feature?: string
          id?: number
          input_tokens?: number | null
          model?: string
          output_tokens?: number | null
          provider?: string
          total_tokens?: number | null
          user_id?: string
        }
        Relationships: []
      }
      ai_usage_counters: {
        Row: {
          requests: number
          scope: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          requests: number
          scope: string
          window_start: string
        }
        Update: {
          requests?: number
          scope?: string
          window_start?: string
        }
        Relationships: []
      }
      app_config: {
        Row: {
          config: Json | null
          created_by: string | null
          created_by_id: string | null
          created_date: string
          id: string
          published_at: string | null
          published_by: string | null
          updated_date: string
        }
        ComputedFields: never
        Insert: {
          config?: Json | null
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          id?: string
          published_at?: string | null
          published_by?: string | null
          updated_date?: string
        }
        Update: {
          config?: Json | null
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          id?: string
          published_at?: string | null
          published_by?: string | null
          updated_date?: string
        }
        Relationships: []
      }
      app_config_draft: {
        Row: {
          config: Json | null
          created_by: string | null
          created_by_id: string | null
          created_date: string
          id: string
          updated_by: string | null
          updated_date: string
        }
        ComputedFields: never
        Insert: {
          config?: Json | null
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          id?: string
          updated_by?: string | null
          updated_date?: string
        }
        Update: {
          config?: Json | null
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          id?: string
          updated_by?: string | null
          updated_date?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          country: string | null
          created_at: string
          detail: string | null
          device: string | null
          id: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          country?: string | null
          created_at?: string
          detail?: string | null
          device?: string | null
          id?: number
          user_id?: string | null
        }
        Update: {
          action?: string
          country?: string | null
          created_at?: string
          detail?: string | null
          device?: string | null
          id?: number
          user_id?: string | null
        }
        Relationships: []
      }
      consent_records: {
        Row: {
          app_version: string | null
          consent_type: string
          created_at: string
          id: string
          language: string | null
          status: string
          text_shown: string | null
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          app_version?: string | null
          consent_type: string
          created_at?: string
          id?: string
          language?: string | null
          status: string
          text_shown?: string | null
          user_id: string
          version: string
        }
        Update: {
          app_version?: string | null
          consent_type?: string
          created_at?: string
          id?: string
          language?: string | null
          status?: string
          text_shown?: string | null
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      exchange_rates: {
        Row: {
          base: string
          created_date: string
          fetched_at: string | null
          id: string
          rates: NonNullable<Json>
          updated_date: string
        }
        ComputedFields: never
        Insert: {
          base?: string
          created_date?: string
          fetched_at?: string | null
          id?: string
          rates: NonNullable<Json>
          updated_date?: string
        }
        Update: {
          base?: string
          created_date?: string
          fetched_at?: string | null
          id?: string
          rates?: NonNullable<Json>
          updated_date?: string
        }
        Relationships: []
      }
      incidents: {
        Row: {
          actions_taken: string | null
          affected_data: string
          created_at: string
          created_by: string | null
          discovered_at: string
          id: string
          regulator_notified: boolean
          users_notified: boolean
        }
        ComputedFields: never
        Insert: {
          actions_taken?: string | null
          affected_data: string
          created_at?: string
          created_by?: string | null
          discovered_at: string
          id?: string
          regulator_notified?: boolean
          users_notified?: boolean
        }
        Update: {
          actions_taken?: string | null
          affected_data?: string
          created_at?: string
          created_by?: string | null
          discovered_at?: string
          id?: string
          regulator_notified?: boolean
          users_notified?: boolean
        }
        Relationships: []
      }
      insights: {
        Row: {
          created_by: string | null
          created_by_id: string | null
          created_date: string
          generated_at: string | null
          id: string
          input_fingerprint: string
          language: string | null
          legacy_created_by_id: string | null
          marker_id: string | null
          payload: Json | null
          scope: string
          updated_date: string
        }
        ComputedFields: never
        Insert: {
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          generated_at?: string | null
          id?: string
          input_fingerprint: string
          language?: string | null
          legacy_created_by_id?: string | null
          marker_id?: string | null
          payload?: Json | null
          scope: string
          updated_date?: string
        }
        Update: {
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          generated_at?: string | null
          id?: string
          input_fingerprint?: string
          language?: string | null
          legacy_created_by_id?: string | null
          marker_id?: string | null
          payload?: Json | null
          scope?: string
          updated_date?: string
        }
        Relationships: []
      }
      legacy_users: {
        Row: {
          claimed_at: string | null
          claimed_by: string | null
          created_date: string | null
          currency: string | null
          date_of_birth: string | null
          email: string
          full_name: string | null
          gender: string | null
          language: string | null
          legacy_id: string
          role: string | null
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          claimed_by?: string | null
          created_date?: string | null
          currency?: string | null
          date_of_birth?: string | null
          email: string
          full_name?: string | null
          gender?: string | null
          language?: string | null
          legacy_id: string
          role?: string | null
        }
        Update: {
          claimed_at?: string | null
          claimed_by?: string | null
          created_date?: string | null
          currency?: string | null
          date_of_birth?: string | null
          email?: string
          full_name?: string | null
          gender?: string | null
          language?: string | null
          legacy_id?: string
          role?: string | null
        }
        Relationships: []
      }
      markers: {
        Row: {
          aliases: string[]
          alt_units: string[]
          applies_to: string
          catalogue_key: string | null
          category: string
          created_by: string | null
          created_by_id: string | null
          created_date: string
          default_female_lower: number | null
          default_female_upper: number | null
          default_male_lower: number | null
          default_male_upper: number | null
          display_order: number | null
          family_key: string | null
          female_lower: number | null
          female_upper: number | null
          good_direction: string | null
          group_key: string | null
          icon: string | null
          icon_bg: string | null
          icon_color: string | null
          id: string
          male_lower: number | null
          male_upper: number | null
          marker_form: string
          name: string
          name_ar: string | null
          optimal_lower: number | null
          optimal_upper: number | null
          sex_specific: boolean
          subcategory: string | null
          suboptimal_lower: number | null
          suboptimal_upper: number | null
          subtitle: string | null
          unit: string
          updated_date: string
        }
        ComputedFields: never
        Insert: {
          aliases?: string[]
          alt_units?: string[]
          applies_to?: string
          catalogue_key?: string | null
          category: string
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          default_female_lower?: number | null
          default_female_upper?: number | null
          default_male_lower?: number | null
          default_male_upper?: number | null
          display_order?: number | null
          family_key?: string | null
          female_lower?: number | null
          female_upper?: number | null
          good_direction?: string | null
          group_key?: string | null
          icon?: string | null
          icon_bg?: string | null
          icon_color?: string | null
          id?: string
          male_lower?: number | null
          male_upper?: number | null
          marker_form?: string
          name: string
          name_ar?: string | null
          optimal_lower?: number | null
          optimal_upper?: number | null
          sex_specific?: boolean
          subcategory?: string | null
          suboptimal_lower?: number | null
          suboptimal_upper?: number | null
          subtitle?: string | null
          unit: string
          updated_date?: string
        }
        Update: {
          aliases?: string[]
          alt_units?: string[]
          applies_to?: string
          catalogue_key?: string | null
          category?: string
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          default_female_lower?: number | null
          default_female_upper?: number | null
          default_male_lower?: number | null
          default_male_upper?: number | null
          display_order?: number | null
          family_key?: string | null
          female_lower?: number | null
          female_upper?: number | null
          good_direction?: string | null
          group_key?: string | null
          icon?: string | null
          icon_bg?: string | null
          icon_color?: string | null
          id?: string
          male_lower?: number | null
          male_upper?: number | null
          marker_form?: string
          name?: string
          name_ar?: string | null
          optimal_lower?: number | null
          optimal_upper?: number | null
          sex_specific?: boolean
          subcategory?: string | null
          suboptimal_lower?: number | null
          suboptimal_upper?: number | null
          subtitle?: string | null
          unit?: string
          updated_date?: string
        }
        Relationships: []
      }
      privacy_requests: {
        Row: {
          admin_note: string | null
          created_at: string
          due_date: string
          id: string
          message: string
          request_type: string
          status: string
          updated_at: string
          user_email: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          due_date?: string
          id?: string
          message: string
          request_type: string
          status?: string
          updated_at?: string
          user_email?: string | null
          user_id: string
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          due_date?: string
          id?: string
          message?: string
          request_type?: string
          status?: string
          updated_at?: string
          user_email?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_date: string
          currency: string | null
          date_of_birth: string | null
          email: string | null
          full_name: string | null
          gender: string | null
          id: string
          language: string | null
          legacy_id: string | null
          updated_date: string
        }
        ComputedFields: never
        Insert: {
          created_date?: string
          currency?: string | null
          date_of_birth?: string | null
          email?: string | null
          full_name?: string | null
          gender?: string | null
          id: string
          language?: string | null
          legacy_id?: string | null
          updated_date?: string
        }
        Update: {
          created_date?: string
          currency?: string | null
          date_of_birth?: string | null
          email?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          language?: string | null
          legacy_id?: string | null
          updated_date?: string
        }
        Relationships: []
      }
      retest_config: {
        Row: {
          created_date: string
          default_interval_weeks_needs_attention: number
          default_interval_weeks_slightly_outside: number
          default_window_days: number
          grouping_gap_days: number
          id: string
          minimum_weeks: number
          reminder_before_last_day_offset_days: number
          reminder_first_day_offset_days: number
          reminder_time: string
          reminder_week_before_offset_days: number
          updated_date: string
        }
        ComputedFields: never
        Insert: {
          created_date?: string
          default_interval_weeks_needs_attention?: number
          default_interval_weeks_slightly_outside?: number
          default_window_days?: number
          grouping_gap_days?: number
          id: string
          minimum_weeks?: number
          reminder_before_last_day_offset_days?: number
          reminder_first_day_offset_days?: number
          reminder_time?: string
          reminder_week_before_offset_days?: number
          updated_date?: string
        }
        Update: {
          created_date?: string
          default_interval_weeks_needs_attention?: number
          default_interval_weeks_slightly_outside?: number
          default_window_days?: number
          grouping_gap_days?: number
          id?: string
          minimum_weeks?: number
          reminder_before_last_day_offset_days?: number
          reminder_first_day_offset_days?: number
          reminder_time?: string
          reminder_week_before_offset_days?: number
          updated_date?: string
        }
        Relationships: []
      }
      retest_package_items: {
        Row: {
          created_by: string | null
          created_by_id: string
          created_date: string
          done_date: string | null
          done_result_id: string | null
          event_id: string
          id: string
          marker_id: string
          marker_name: string
          state: string
          status: string
          unit: string | null
          updated_date: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          created_by?: string | null
          created_by_id?: string
          created_date?: string
          done_date?: string | null
          done_result_id?: string | null
          event_id: string
          id?: string
          marker_id: string
          marker_name?: string
          state?: string
          status?: string
          unit?: string | null
          updated_date?: string
          value?: number | null
        }
        Update: {
          created_by?: string | null
          created_by_id?: string
          created_date?: string
          done_date?: string | null
          done_result_id?: string | null
          event_id?: string
          id?: string
          marker_id?: string
          marker_name?: string
          state?: string
          status?: string
          unit?: string | null
          updated_date?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "retest_package_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "test_reminders"
            referencedColumns: ["id"]
          },
        ]
      }
      retest_settings: {
        Row: {
          created_date: string
          default_interval_weeks_needs_attention: number
          default_interval_weeks_slightly_outside: number
          default_window_days: number
          id: string
          interval_weeks_needs_attention: number
          interval_weeks_slightly_outside: number
          marker_id: string
          updated_date: string
          window_days: number
        }
        ComputedFields: never
        Insert: {
          created_date?: string
          default_interval_weeks_needs_attention: number
          default_interval_weeks_slightly_outside: number
          default_window_days?: number
          id?: string
          interval_weeks_needs_attention: number
          interval_weeks_slightly_outside: number
          marker_id: string
          updated_date?: string
          window_days?: number
        }
        Update: {
          created_date?: string
          default_interval_weeks_needs_attention?: number
          default_interval_weeks_slightly_outside?: number
          default_window_days?: number
          id?: string
          interval_weeks_needs_attention?: number
          interval_weeks_slightly_outside?: number
          marker_id?: string
          updated_date?: string
          window_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "retest_settings_marker_id_fkey"
            columns: ["marker_id"]
            isOneToOne: true
            referencedRelation: "markers"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          amount_usd: number | null
          billed_amount: number | null
          billed_currency: string | null
          created_by: string | null
          created_by_id: string | null
          created_date: string
          ends_date: string | null
          id: string
          legacy_created_by_id: string | null
          legacy_user_id: string | null
          payment_status: string | null
          plan: string
          provider: string | null
          started_date: string | null
          status: string
          transaction_id: string | null
          transaction_uuid: string | null
          updated_date: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_usd?: number | null
          billed_amount?: number | null
          billed_currency?: string | null
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          ends_date?: string | null
          id?: string
          legacy_created_by_id?: string | null
          legacy_user_id?: string | null
          payment_status?: string | null
          plan: string
          provider?: string | null
          started_date?: string | null
          status?: string
          transaction_id?: string | null
          transaction_uuid?: string | null
          updated_date?: string
          user_id?: string | null
        }
        Update: {
          amount_usd?: number | null
          billed_amount?: number | null
          billed_currency?: string | null
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          ends_date?: string | null
          id?: string
          legacy_created_by_id?: string | null
          legacy_user_id?: string | null
          payment_status?: string | null
          plan?: string
          provider?: string | null
          started_date?: string | null
          status?: string
          transaction_id?: string | null
          transaction_uuid?: string | null
          updated_date?: string
          user_id?: string | null
        }
        Relationships: []
      }
      terms_acceptances: {
        Row: {
          accepted_at: string
          created_by: string | null
          created_by_id: string | null
          created_date: string
          id: string
          language: string | null
          legacy_created_by_id: string | null
          legacy_user_id: string | null
          updated_date: string
          user_email: string | null
          user_id: string | null
          version: string
        }
        ComputedFields: never
        Insert: {
          accepted_at: string
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          id?: string
          language?: string | null
          legacy_created_by_id?: string | null
          legacy_user_id?: string | null
          updated_date?: string
          user_email?: string | null
          user_id?: string | null
          version: string
        }
        Update: {
          accepted_at?: string
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          id?: string
          language?: string | null
          legacy_created_by_id?: string | null
          legacy_user_id?: string | null
          updated_date?: string
          user_email?: string | null
          user_id?: string | null
          version?: string
        }
        Relationships: []
      }
      test_reminders: {
        Row: {
          created_by: string | null
          created_by_id: string | null
          created_date: string
          description: string | null
          end_date: string | null
          id: string
          kind: string
          legacy_created_by_id: string | null
          marker_name: string
          parent_event_id: string | null
          start_date: string | null
          status: string | null
          status_label: string | null
          test_date: string
          test_time: string | null
          title: string | null
          updated_date: string
        }
        ComputedFields: never
        Insert: {
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          description?: string | null
          end_date?: string | null
          id?: string
          kind?: string
          legacy_created_by_id?: string | null
          marker_name: string
          parent_event_id?: string | null
          start_date?: string | null
          status?: string | null
          status_label?: string | null
          test_date: string
          test_time?: string | null
          title?: string | null
          updated_date?: string
        }
        Update: {
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          description?: string | null
          end_date?: string | null
          id?: string
          kind?: string
          legacy_created_by_id?: string | null
          marker_name?: string
          parent_event_id?: string | null
          start_date?: string | null
          status?: string | null
          status_label?: string | null
          test_date?: string
          test_time?: string | null
          title?: string | null
          updated_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_reminders_parent_event_fk"
            columns: ["parent_event_id"]
            isOneToOne: false
            referencedRelation: "test_reminders"
            referencedColumns: ["id"]
          },
        ]
      }
      test_results: {
        Row: {
          attachment_url: string | null
          category: string | null
          category_used: string | null
          context_tag: string | null
          created_by: string | null
          created_by_id: string | null
          created_date: string
          full_reference_text: string | null
          id: string
          lab_comment: string | null
          laboratory_name: string | null
          legacy_created_by_id: string | null
          lower_limit: number | null
          marker_id: string | null
          marker_name: string
          notes: string | null
          printed_unit: string | null
          printed_value: number | null
          range_source: string | null
          reference_categories: Json | null
          reference_label: string | null
          reference_lower: number | null
          reference_range: string | null
          reference_tiers: Json | null
          reference_type: string | null
          reference_uncertain: boolean | null
          reference_upper: number | null
          source: string | null
          status: string | null
          subcategory: string | null
          subtitle: string | null
          test_date: string
          test_time: string | null
          tier_label: string | null
          time_of_day: string
          uncertain: boolean | null
          unit: string
          unit_note: string | null
          updated_date: string
          upper_limit: number | null
          value: number
        }
        ComputedFields: never
        Insert: {
          attachment_url?: string | null
          category?: string | null
          category_used?: string | null
          context_tag?: string | null
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          full_reference_text?: string | null
          id?: string
          lab_comment?: string | null
          laboratory_name?: string | null
          legacy_created_by_id?: string | null
          lower_limit?: number | null
          marker_id?: string | null
          marker_name: string
          notes?: string | null
          printed_unit?: string | null
          printed_value?: number | null
          range_source?: string | null
          reference_categories?: Json | null
          reference_label?: string | null
          reference_lower?: number | null
          reference_range?: string | null
          reference_tiers?: Json | null
          reference_type?: string | null
          reference_uncertain?: boolean | null
          reference_upper?: number | null
          source?: string | null
          status?: string | null
          subcategory?: string | null
          subtitle?: string | null
          test_date: string
          test_time?: string | null
          tier_label?: string | null
          time_of_day?: string
          uncertain?: boolean | null
          unit: string
          unit_note?: string | null
          updated_date?: string
          upper_limit?: number | null
          value: number
        }
        Update: {
          attachment_url?: string | null
          category?: string | null
          category_used?: string | null
          context_tag?: string | null
          created_by?: string | null
          created_by_id?: string | null
          created_date?: string
          full_reference_text?: string | null
          id?: string
          lab_comment?: string | null
          laboratory_name?: string | null
          legacy_created_by_id?: string | null
          lower_limit?: number | null
          marker_id?: string | null
          marker_name?: string
          notes?: string | null
          printed_unit?: string | null
          printed_value?: number | null
          range_source?: string | null
          reference_categories?: Json | null
          reference_label?: string | null
          reference_lower?: number | null
          reference_range?: string | null
          reference_tiers?: Json | null
          reference_type?: string | null
          reference_uncertain?: boolean | null
          reference_upper?: number | null
          source?: string | null
          status?: string | null
          subcategory?: string | null
          subtitle?: string | null
          test_date?: string
          test_time?: string | null
          tier_label?: string | null
          time_of_day?: string
          uncertain?: boolean | null
          unit?: string
          unit_note?: string | null
          updated_date?: string
          upper_limit?: number | null
          value?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_legacy_for_user: { Args: { _uid: string }; Returns: string }
      claim_my_legacy_account: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      consume_ai_allowance: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      delete_report_data: { Args: { _attachment_url: string }; Returns: Json }
      has_active_access: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      log_audit: {
        Args: { _action: string; _detail?: string; _device?: string }
        Returns: undefined
      }
      remove_result_for_replacement: {
        Args: { _delete_id: string }
        Returns: undefined
      }
      resolve_duplicate_result: {
        Args: { _delete_id: string; _keep_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
