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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_skill_suggestions: {
        Row: {
          accepted: boolean
          care_need_type: Database["public"]["Enums"]["care_need_type"]
          created_at: string
          id: string
          sitter_profile_id: string
          source_document_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted?: boolean
          care_need_type: Database["public"]["Enums"]["care_need_type"]
          created_at?: string
          id?: string
          sitter_profile_id: string
          source_document_id?: string | null
        }
        Update: {
          accepted?: boolean
          care_need_type?: Database["public"]["Enums"]["care_need_type"]
          created_at?: string
          id?: string
          sitter_profile_id?: string
          source_document_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_skill_suggestions_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_skill_suggestions_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
          {
            foreignKeyName: "ai_skill_suggestions_source_document_id_fkey"
            columns: ["source_document_id"]
            isOneToOne: false
            referencedRelation: "sitter_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          id: string
          metadata: NonNullable<Json>
          target_id: string | null
          target_type: string
          timestamp: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          id?: string
          metadata?: NonNullable<Json>
          target_id?: string | null
          target_type: string
          timestamp?: string
          user_id: string
        }
        Update: {
          action?: string
          id?: string
          metadata?: NonNullable<Json>
          target_id?: string | null
          target_type?: string
          timestamp?: string
          user_id?: string
        }
        Relationships: []
      }
      availability_slots: {
        Row: {
          created_at: string
          day_of_week: number
          end_time: string
          ends_next_day: boolean
          id: string
          is_recurring: boolean
          sitter_profile_id: string
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          end_time: string
          ends_next_day?: boolean
          id?: string
          is_recurring?: boolean
          sitter_profile_id: string
          start_time: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          end_time?: string
          ends_next_day?: boolean
          id?: string
          is_recurring?: boolean
          sitter_profile_id?: string
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_slots_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "availability_slots_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      beta_invite_redemptions: {
        Row: {
          email: string | null
          id: string
          invite_id: string
          redeemed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          id?: string
          invite_id: string
          redeemed_at?: string
          user_id: string
        }
        Update: {
          email?: string | null
          id?: string
          invite_id?: string
          redeemed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "beta_invite_redemptions_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "beta_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      beta_invites: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          is_active: boolean
          max_uses: number
          note: string | null
          used_count: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number
          note?: string | null
          used_count?: number
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number
          note?: string | null
          used_count?: number
        }
        Relationships: []
      }
      billing_cancellations: {
        Row: {
          cancelled_at: string
          id: string
          parent_id: string
          sitter_profile_id: string
          source_id: string
          source_type: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string
          id?: string
          parent_id: string
          sitter_profile_id: string
          source_id: string
          source_type: string
        }
        Update: {
          cancelled_at?: string
          id?: string
          parent_id?: string
          sitter_profile_id?: string
          source_id?: string
          source_type?: string
        }
        Relationships: []
      }
      billing_history: {
        Row: {
          booking_count: number
          child_id: string
          created_at: string
          health_insurance: string
          id: string
          is_paid: boolean | null
          paid_at: string | null
          parent_id: string
          pdf_file_path: string | null
          period_end: string | null
          period_start: string | null
          submission_status: string
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          booking_count?: number
          child_id: string
          created_at?: string
          health_insurance?: string
          id?: string
          is_paid?: boolean | null
          paid_at?: string | null
          parent_id: string
          pdf_file_path?: string | null
          period_end?: string | null
          period_start?: string | null
          submission_status?: string
          total_amount?: number
        }
        Update: {
          booking_count?: number
          child_id?: string
          created_at?: string
          health_insurance?: string
          id?: string
          is_paid?: boolean | null
          paid_at?: string | null
          parent_id?: string
          pdf_file_path?: string | null
          period_end?: string | null
          period_start?: string | null
          submission_status?: string
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "billing_history_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_submissions: {
        Row: {
          amount: number
          billing_history_id: string
          created_at: string
          hours: number
          id: string
          sitter_profile_id: string
          source_id: string
          source_type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          billing_history_id: string
          created_at?: string
          hours: number
          id?: string
          sitter_profile_id: string
          source_id: string
          source_type: string
        }
        Update: {
          amount?: number
          billing_history_id?: string
          created_at?: string
          hours?: number
          id?: string
          sitter_profile_id?: string
          source_id?: string
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_submissions_billing_history_id_fkey"
            columns: ["billing_history_id"]
            isOneToOne: false
            referencedRelation: "billing_history"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          actual_end: string | null
          actual_start: string | null
          billing_type: string | null
          created_at: string
          day_of_week: number
          end_time: string
          ends_next_day: boolean
          hourly_rate_at_booking: number | null
          id: string
          message: string | null
          parent_completion_confirmed_at: string | null
          parent_confirmed_at: string | null
          parent_ended_at: string | null
          parent_id: string
          parent_started_at: string | null
          platform_fee: number | null
          response_note: string | null
          sitter_confirmed_at: string | null
          sitter_earnings: number | null
          sitter_ended_at: string | null
          sitter_profile_id: string
          sitter_signature_confirmed_at: string | null
          sitter_started_at: string | null
          start_time: string
          status: Database["public"]["Enums"]["booking_status"]
          total_price: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_end?: string | null
          actual_start?: string | null
          billing_type?: string | null
          created_at?: string
          day_of_week: number
          end_time: string
          ends_next_day?: boolean
          hourly_rate_at_booking?: number | null
          id?: string
          message?: string | null
          parent_completion_confirmed_at?: string | null
          parent_confirmed_at?: string | null
          parent_ended_at?: string | null
          parent_id: string
          parent_started_at?: string | null
          platform_fee?: number | null
          response_note?: string | null
          sitter_confirmed_at?: string | null
          sitter_earnings?: number | null
          sitter_ended_at?: string | null
          sitter_profile_id: string
          sitter_signature_confirmed_at?: string | null
          sitter_started_at?: string | null
          start_time: string
          status?: Database["public"]["Enums"]["booking_status"]
          total_price?: number | null
          updated_at?: string
        }
        Update: {
          actual_end?: string | null
          actual_start?: string | null
          billing_type?: string | null
          created_at?: string
          day_of_week?: number
          end_time?: string
          ends_next_day?: boolean
          hourly_rate_at_booking?: number | null
          id?: string
          message?: string | null
          parent_completion_confirmed_at?: string | null
          parent_confirmed_at?: string | null
          parent_ended_at?: string | null
          parent_id?: string
          parent_started_at?: string | null
          platform_fee?: number | null
          response_note?: string | null
          sitter_confirmed_at?: string | null
          sitter_earnings?: number | null
          sitter_ended_at?: string | null
          sitter_profile_id?: string
          sitter_signature_confirmed_at?: string | null
          sitter_started_at?: string | null
          start_time?: string
          status?: Database["public"]["Enums"]["booking_status"]
          total_price?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      care_needs_catalog: {
        Row: {
          category: Database["public"]["Enums"]["care_need_category"]
          id: string
          label: string
          need_type: Database["public"]["Enums"]["care_need_type"]
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["care_need_category"]
          id?: string
          label: string
          need_type: Database["public"]["Enums"]["care_need_type"]
          sort_order?: number
        }
        Update: {
          category?: Database["public"]["Enums"]["care_need_category"]
          id?: string
          label?: string
          need_type?: Database["public"]["Enums"]["care_need_type"]
          sort_order?: number
        }
        Relationships: []
      }
      certificate_review_attempts: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      child_care_needs: {
        Row: {
          care_need_type: Database["public"]["Enums"]["care_need_type"]
          child_id: string
          created_at: string
          id: string
          severity: string | null
        }
        ComputedFields: never
        Insert: {
          care_need_type: Database["public"]["Enums"]["care_need_type"]
          child_id: string
          created_at?: string
          id?: string
          severity?: string | null
        }
        Update: {
          care_need_type?: Database["public"]["Enums"]["care_need_type"]
          child_id?: string
          created_at?: string
          id?: string
          severity?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "child_care_needs_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      child_required_qualifications: {
        Row: {
          child_id: string
          created_at: string
          id: string
          qualification_key: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          id?: string
          qualification_key: string
        }
        Update: {
          child_id?: string
          created_at?: string
          id?: string
          qualification_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_required_qualifications_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      child_required_skills: {
        Row: {
          child_id: string
          created_at: string
          id: string
          skill_key: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          id?: string
          skill_key: string
        }
        Update: {
          child_id?: string
          created_at?: string
          id?: string
          skill_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_required_skills_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      children: {
        Row: {
          allergic_to_pets: boolean
          avatar_url: string | null
          birth_year: number | null
          care_level: number | null
          communication_methods: Database["public"]["Enums"]["communication_type"][]
          created_at: string
          diagnoses: string[]
          first_name: string
          health_insurance: string | null
          id: string
          insurance_number: string | null
          languages: string[]
          last_billing_generated_at: string | null
          mental_cognitive_needs: string[]
          native_languages: string[]
          notes: string | null
          parent_id: string
          physical_medical_needs: string[]
          smoke_sensitive: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allergic_to_pets?: boolean
          avatar_url?: string | null
          birth_year?: number | null
          care_level?: number | null
          communication_methods?: Database["public"]["Enums"]["communication_type"][]
          created_at?: string
          diagnoses?: string[]
          first_name: string
          health_insurance?: string | null
          id?: string
          insurance_number?: string | null
          languages?: string[]
          last_billing_generated_at?: string | null
          mental_cognitive_needs?: string[]
          native_languages?: string[]
          notes?: string | null
          parent_id: string
          physical_medical_needs?: string[]
          smoke_sensitive?: boolean
          updated_at?: string
        }
        Update: {
          allergic_to_pets?: boolean
          avatar_url?: string | null
          birth_year?: number | null
          care_level?: number | null
          communication_methods?: Database["public"]["Enums"]["communication_type"][]
          created_at?: string
          diagnoses?: string[]
          first_name?: string
          health_insurance?: string | null
          id?: string
          insurance_number?: string | null
          languages?: string[]
          last_billing_generated_at?: string | null
          mental_cognitive_needs?: string[]
          native_languages?: string[]
          notes?: string | null
          parent_id?: string
          physical_medical_needs?: string[]
          smoke_sensitive?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      confirmation_logs: {
        Row: {
          app_version: string
          confirmed_at: string
          document_type: string
          full_name: string
          id: string
          ip_address: string | null
          pdf_file_path: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_version?: string
          confirmed_at?: string
          document_type: string
          full_name: string
          id?: string
          ip_address?: string | null
          pdf_file_path?: string | null
          user_id: string
        }
        Update: {
          app_version?: string
          confirmed_at?: string
          document_type?: string
          full_name?: string
          id?: string
          ip_address?: string | null
          pdf_file_path?: string | null
          user_id?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          parent_id: string
          sitter_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          parent_id: string
          sitter_user_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          parent_id?: string
          sitter_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          parent_id: string
          sitter_profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          parent_id: string
          sitter_profile_id: string
        }
        Update: {
          created_at?: string
          id?: string
          parent_id?: string
          sitter_profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      feedback: {
        Row: {
          created_at: string
          id: string
          message: string
          status: string
          user_id: string
          user_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          status?: string
          user_id: string
          user_name?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          status?: string
          user_id?: string
          user_name?: string
        }
        Relationships: []
      }
      fuehrungszeugnis_sightings: {
        Row: {
          created_at: string
          document_id: string | null
          id: string
          recorded_by: string | null
          sitter_profile_id: string
          valid_until: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_id?: string | null
          id?: string
          recorded_by?: string | null
          sitter_profile_id: string
          valid_until: string
          viewed_at: string
        }
        Update: {
          created_at?: string
          document_id?: string | null
          id?: string
          recorded_by?: string | null
          sitter_profile_id?: string
          valid_until?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fuehrungszeugnis_sightings_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sitter_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fuehrungszeugnis_sightings_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fuehrungszeugnis_sightings_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      health_data_consents: {
        Row: {
          child_id: string | null
          consent_type: string
          consented_at: string
          created_at: string
          document_version: string | null
          id: string
          ip_address: string | null
          revoked_at: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          child_id?: string | null
          consent_type?: string
          consented_at?: string
          created_at?: string
          document_version?: string | null
          id?: string
          ip_address?: string | null
          revoked_at?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          child_id?: string | null
          consent_type?: string
          consented_at?: string
          created_at?: string
          document_version?: string | null
          id?: string
          ip_address?: string | null
          revoked_at?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "health_data_consents_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_trackings: {
        Row: {
          confirmed_at: string | null
          created_at: string
          created_by: string
          date: string
          end_time: string
          ends_next_day: boolean
          id: string
          notes: string | null
          parent_confirmed_at: string | null
          parent_id: string
          sitter_confirmed_at: string | null
          sitter_profile_id: string
          start_time: string
          status: string
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          created_by: string
          date: string
          end_time: string
          ends_next_day?: boolean
          id?: string
          notes?: string | null
          parent_confirmed_at?: string | null
          parent_id: string
          sitter_confirmed_at?: string | null
          sitter_profile_id: string
          start_time: string
          status?: string
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          created_by?: string
          date?: string
          end_time?: string
          ends_next_day?: boolean
          id?: string
          notes?: string | null
          parent_confirmed_at?: string | null
          parent_id?: string
          sitter_confirmed_at?: string | null
          sitter_profile_id?: string
          start_time?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_trackings_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_trackings_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      plz_geodata: {
        Row: {
          lat: number
          lon: number
          plz: string
        }
        ComputedFields: never
        Insert: {
          lat: number
          lon: number
          plz: string
        }
        Update: {
          lat?: number
          lon?: number
          plz?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          billing_status: string
          bio: string | null
          budget_boost_active: boolean | null
          care_level: number | null
          city: string | null
          created_at: string
          external_spent: number | null
          full_name: string
          has_pets: boolean | null
          id: string
          is_blocked: boolean
          is_pioneer: boolean
          is_smoker: boolean | null
          languages: string[]
          last_name: string | null
          native_languages: string[]
          pioneer_card_dismissed_at: string | null
          pioneer_status: string
          plans_verhinderungspflege: boolean
          postal_code: string | null
          updated_at: string
          user_id: string
          uses_entlastungsbetrag: string
          wizard_completed: boolean
          works_under_30h: boolean
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          billing_status?: string
          bio?: string | null
          budget_boost_active?: boolean | null
          care_level?: number | null
          city?: string | null
          created_at?: string
          external_spent?: number | null
          full_name?: string
          has_pets?: boolean | null
          id?: string
          is_blocked?: boolean
          is_pioneer?: boolean
          is_smoker?: boolean | null
          languages?: string[]
          last_name?: string | null
          native_languages?: string[]
          pioneer_card_dismissed_at?: string | null
          pioneer_status?: string
          plans_verhinderungspflege?: boolean
          postal_code?: string | null
          updated_at?: string
          user_id: string
          uses_entlastungsbetrag?: string
          wizard_completed?: boolean
          works_under_30h?: boolean
        }
        Update: {
          avatar_url?: string | null
          billing_status?: string
          bio?: string | null
          budget_boost_active?: boolean | null
          care_level?: number | null
          city?: string | null
          created_at?: string
          external_spent?: number | null
          full_name?: string
          has_pets?: boolean | null
          id?: string
          is_blocked?: boolean
          is_pioneer?: boolean
          is_smoker?: boolean | null
          languages?: string[]
          last_name?: string | null
          native_languages?: string[]
          pioneer_card_dismissed_at?: string | null
          pioneer_status?: string
          plans_verhinderungspflege?: boolean
          postal_code?: string | null
          updated_at?: string
          user_id?: string
          uses_entlastungsbetrag?: string
          wizard_completed?: boolean
          works_under_30h?: boolean
        }
        Relationships: []
      }
      profiles_private: {
        Row: {
          care_start_date: string | null
          child_name_for_billing: string | null
          created_at: string
          house_number: string | null
          iban: string | null
          insurance_number: string | null
          pension_application_generated_at: string | null
          preferred_insurance_key: string | null
          profile_id: string
          rv_number: string | null
          signature_data: string | null
          street: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          care_start_date?: string | null
          child_name_for_billing?: string | null
          created_at?: string
          house_number?: string | null
          iban?: string | null
          insurance_number?: string | null
          pension_application_generated_at?: string | null
          preferred_insurance_key?: string | null
          profile_id: string
          rv_number?: string | null
          signature_data?: string | null
          street?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          care_start_date?: string | null
          child_name_for_billing?: string | null
          created_at?: string
          house_number?: string | null
          iban?: string | null
          insurance_number?: string | null
          pension_application_generated_at?: string | null
          preferred_insurance_key?: string | null
          profile_id?: string
          rv_number?: string | null
          signature_data?: string | null
          street?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          booking_id: string
          comment: string | null
          created_at: string
          id: string
          parent_id: string
          rating: number
          sitter_profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          comment?: string | null
          created_at?: string
          id?: string
          parent_id: string
          rating: number
          sitter_profile_id: string
          updated_at?: string
        }
        Update: {
          booking_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          parent_id?: string
          rating?: number
          sitter_profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      sitter_availability_slots: {
        Row: {
          created_at: string
          day_date: string
          hour_of_day: number
          id: string
          sitter_profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_date: string
          hour_of_day: number
          id?: string
          sitter_profile_id: string
        }
        Update: {
          created_at?: string
          day_date?: string
          hour_of_day?: number
          id?: string
          sitter_profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sitter_availability_slots_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitter_availability_slots_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      sitter_care_competencies: {
        Row: {
          care_need_type: Database["public"]["Enums"]["care_need_type"]
          created_at: string
          id: string
          is_ai_verified: boolean
          sitter_profile_id: string
        }
        ComputedFields: never
        Insert: {
          care_need_type: Database["public"]["Enums"]["care_need_type"]
          created_at?: string
          id?: string
          is_ai_verified?: boolean
          sitter_profile_id: string
        }
        Update: {
          care_need_type?: Database["public"]["Enums"]["care_need_type"]
          created_at?: string
          id?: string
          is_ai_verified?: boolean
          sitter_profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sitter_care_competencies_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitter_care_competencies_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      sitter_documents: {
        Row: {
          copy_purged_at: string | null
          created_at: string
          document_type: string
          education_id: string | null
          education_label: string | null
          file_path: string
          id: string
          sitter_profile_id: string
          updated_at: string
          validated_at: string | null
          validation_status: Database["public"]["Enums"]["document_status"]
          validator_notes: string | null
        }
        ComputedFields: never
        Insert: {
          copy_purged_at?: string | null
          created_at?: string
          document_type?: string
          education_id?: string | null
          education_label?: string | null
          file_path: string
          id?: string
          sitter_profile_id: string
          updated_at?: string
          validated_at?: string | null
          validation_status?: Database["public"]["Enums"]["document_status"]
          validator_notes?: string | null
        }
        Update: {
          copy_purged_at?: string | null
          created_at?: string
          document_type?: string
          education_id?: string | null
          education_label?: string | null
          file_path?: string
          id?: string
          sitter_profile_id?: string
          updated_at?: string
          validated_at?: string | null
          validation_status?: Database["public"]["Enums"]["document_status"]
          validator_notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sitter_documents_education_id_fkey"
            columns: ["education_id"]
            isOneToOne: false
            referencedRelation: "sitter_educations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitter_documents_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitter_documents_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      sitter_educations: {
        Row: {
          created_at: string
          education_type: string
          id: string
          label: string
          sitter_profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          education_type: string
          id?: string
          label: string
          sitter_profile_id: string
        }
        Update: {
          created_at?: string
          education_type?: string
          id?: string
          label?: string
          sitter_profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sitter_educations_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitter_educations_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      sitter_profile_specializations: {
        Row: {
          created_at: string
          id: string
          sitter_profile_id: string
          specialization: Database["public"]["Enums"]["specialization_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          sitter_profile_id: string
          specialization: Database["public"]["Enums"]["specialization_type"]
        }
        Update: {
          created_at?: string
          id?: string
          sitter_profile_id?: string
          specialization?: Database["public"]["Enums"]["specialization_type"]
        }
        Relationships: [
          {
            foreignKeyName: "sitter_profile_specializations_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitter_profile_specializations_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      sitter_profile_views: {
        Row: {
          created_at: string
          id: string
          sitter_profile_id: string
          viewer_session_id: string | null
          viewer_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          sitter_profile_id: string
          viewer_session_id?: string | null
          viewer_user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          sitter_profile_id?: string
          viewer_session_id?: string | null
          viewer_user_id?: string | null
        }
        Relationships: []
      }
      sitter_profiles: {
        Row: {
          created_at: string
          experience_years: number | null
          has_pets: boolean | null
          highlight_expires_at: string | null
          hourly_rate: number | null
          id: string
          is_career_changer: boolean
          is_highlighted: boolean
          is_smoker: boolean | null
          is_verified: boolean | null
          languages: string[] | null
          max_radius_km: number
          native_languages: string[]
          profile_id: string
          qualifications: string | null
          setting_preference: string[] | null
          updated_at: string
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          experience_years?: number | null
          has_pets?: boolean | null
          highlight_expires_at?: string | null
          hourly_rate?: number | null
          id?: string
          is_career_changer?: boolean
          is_highlighted?: boolean
          is_smoker?: boolean | null
          is_verified?: boolean | null
          languages?: string[] | null
          max_radius_km?: number
          native_languages?: string[]
          profile_id: string
          qualifications?: string | null
          setting_preference?: string[] | null
          updated_at?: string
          verification_status?: string
        }
        Update: {
          created_at?: string
          experience_years?: number | null
          has_pets?: boolean | null
          highlight_expires_at?: string | null
          hourly_rate?: number | null
          id?: string
          is_career_changer?: boolean
          is_highlighted?: boolean
          is_smoker?: boolean | null
          is_verified?: boolean | null
          languages?: string[] | null
          max_radius_km?: number
          native_languages?: string[]
          profile_id?: string
          qualifications?: string | null
          setting_preference?: string[] | null
          updated_at?: string
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sitter_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sitter_profiles_private: {
        Row: {
          address: string | null
          birth_date: string | null
          city: string | null
          created_at: string
          email: string | null
          house_number: string | null
          phone: string | null
          postal_code: string | null
          qualification_category: string | null
          qualification_description: string | null
          sitter_profile_id: string
          street: string | null
          tax_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          birth_date?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          house_number?: string | null
          phone?: string | null
          postal_code?: string | null
          qualification_category?: string | null
          qualification_description?: string | null
          sitter_profile_id: string
          street?: string | null
          tax_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          birth_date?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          house_number?: string | null
          phone?: string | null
          postal_code?: string | null
          qualification_category?: string | null
          qualification_description?: string | null
          sitter_profile_id?: string
          street?: string | null
          tax_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      sitter_special_skills: {
        Row: {
          created_at: string
          id: string
          sitter_profile_id: string
          skill_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          sitter_profile_id: string
          skill_key: string
        }
        Update: {
          created_at?: string
          id?: string
          sitter_profile_id?: string
          skill_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "sitter_special_skills_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitter_special_skills_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      sitter_time_slots: {
        Row: {
          created_at: string
          day_of_week: number
          id: string
          sitter_profile_id: string
          time_slot: Database["public"]["Enums"]["time_slot_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          id?: string
          sitter_profile_id: string
          time_slot: Database["public"]["Enums"]["time_slot_type"]
        }
        Update: {
          created_at?: string
          day_of_week?: number
          id?: string
          sitter_profile_id?: string
          time_slot?: Database["public"]["Enums"]["time_slot_type"]
        }
        Relationships: [
          {
            foreignKeyName: "sitter_time_slots_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitter_time_slots_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      sitter_verifications: {
        Row: {
          admin_notes: string | null
          ai_recommendation: string | null
          confidence_score: number | null
          created_at: string
          document_category: string | null
          document_id: string
          education_match: boolean | null
          full_name: string | null
          id: string
          issue_date: string | null
          issuing_institution: string | null
          qualification_type: string | null
          sitter_profile_id: string
          skills_summary: string | null
          status: string
          verification_source: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          ai_recommendation?: string | null
          confidence_score?: number | null
          created_at?: string
          document_category?: string | null
          document_id: string
          education_match?: boolean | null
          full_name?: string | null
          id?: string
          issue_date?: string | null
          issuing_institution?: string | null
          qualification_type?: string | null
          sitter_profile_id: string
          skills_summary?: string | null
          status?: string
          verification_source?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          admin_notes?: string | null
          ai_recommendation?: string | null
          confidence_score?: number | null
          created_at?: string
          document_category?: string | null
          document_id?: string
          education_match?: boolean | null
          full_name?: string | null
          id?: string
          issue_date?: string | null
          issuing_institution?: string | null
          qualification_type?: string | null
          sitter_profile_id?: string
          skills_summary?: string | null
          status?: string
          verification_source?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sitter_verifications_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sitter_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitter_verifications_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sitter_verifications_sitter_profile_id_fkey"
            columns: ["sitter_profile_id"]
            isOneToOne: false
            referencedRelation: "sitter_verification_effective"
            referencedColumns: ["sitter_profile_id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verification_reset_backup_20261216: {
        Row: {
          backed_up_at: string
          id: string
          old_is_verified: boolean | null
          old_status: string | null
          row_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string
          id?: string
          old_is_verified?: boolean | null
          old_status?: string | null
          row_id: string
          table_name: string
        }
        Update: {
          backed_up_at?: string
          id?: string
          old_is_verified?: boolean | null
          old_status?: string | null
          row_id?: string
          table_name?: string
        }
        Relationships: []
      }
    }
    Views: {
      sitter_verification_effective: {
        Row: {
          is_verified: boolean | null
          ranking_points: number | null
          sitter_profile_id: string | null
          verification_status: string | null
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          is_verified?: never
          ranking_points?: never
          sitter_profile_id?: string | null
          verification_status?: never
          viewed_at?: never
        }
        Update: {
          is_verified?: never
          ranking_points?: never
          sitter_profile_id?: string | null
          verification_status?: never
          viewed_at?: never
        }
        Relationships: []
      }
    }
    Functions: {
      actor_is_blocked: { Args: Record<PropertyKey, never>; Returns: boolean }
      calculate_booking_price: {
        Args: {
          _duration_hours: number
          _hourly_rate: number
          _service_fee?: number
        }
        Returns: {
          platform_fee: number
          sitter_earnings: number
          total_price: number
        }[]
      }
      calculate_distance_km: {
        Args: { lat1: number; lat2: number; lon1: number; lon2: number }
        Returns: number
      }
      can_notify_user: { Args: { _target_user: string }; Returns: boolean }
      consume_certificate_review_attempt: {
        Args: { _user_id: string }
        Returns: boolean
      }
      expand_sitter_competencies: {
        Args: { _comps: string[] }
        Returns: string[]
      }
      fuehrungszeugnis_unprocessed_retention_days: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_matching_sitters:
        | {
            Args: {
              _care_needs?: string[]
              _parent_city?: string
              _parent_plz: string
            }
            Returns: {
              avatar_url: string
              bio: string
              city: string
              distance_km: number
              experience_years: number
              full_name: string
              has_pets: boolean
              highlight_expires_at: string
              hourly_rate: number
              is_full_match: boolean
              is_highlighted: boolean
              is_smoker: boolean
              is_verified: boolean
              languages: string[]
              match_score: number
              matched_needs: string[]
              max_radius_km: number
              native_languages: string[]
              postal_code: string
              profile_id: string
              radius_ok: boolean
              setting_preference: string[]
              sitter_plz: string
              sitter_profile_id: string
              skills_ok: boolean
              user_id: string
            }[]
          }
        | {
            Args: {
              _allergic_to_pets?: boolean
              _care_needs?: string[]
              _child_languages?: string[]
              _parent_city?: string
              _parent_plz: string
              _smoke_sensitive?: boolean
            }
            Returns: {
              avatar_url: string
              bio: string
              city: string
              distance_km: number
              experience_years: number
              full_name: string
              has_pets: boolean
              highlight_expires_at: string
              hourly_rate: number
              is_full_match: boolean
              is_highlighted: boolean
              is_smoker: boolean
              is_verified: boolean
              languages: string[]
              match_score: number
              matched_needs: string[]
              max_radius_km: number
              native_languages: string[]
              postal_code: string
              profile_id: string
              radius_ok: boolean
              setting_preference: string[]
              sitter_plz: string
              sitter_profile_id: string
              skills_ok: boolean
              user_id: string
            }[]
          }
      get_my_profile: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string | null
          billing_status: string
          bio: string | null
          budget_boost_active: boolean | null
          care_level: number | null
          city: string | null
          created_at: string
          external_spent: number | null
          full_name: string
          has_pets: boolean | null
          id: string
          is_blocked: boolean
          is_pioneer: boolean
          is_smoker: boolean | null
          languages: string[]
          last_name: string | null
          native_languages: string[]
          pioneer_card_dismissed_at: string | null
          pioneer_status: string
          plans_verhinderungspflege: boolean
          postal_code: string | null
          updated_at: string
          user_id: string
          uses_entlastungsbetrag: string
          wizard_completed: boolean
          works_under_30h: boolean
        }[]
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_own_sitter_profile_id: { Args: { _user_id: string }; Returns: string }
      get_profile_for_admin: {
        Args: { _user_id: string }
        Returns: {
          avatar_url: string | null
          billing_status: string
          bio: string | null
          budget_boost_active: boolean | null
          care_level: number | null
          city: string | null
          created_at: string
          external_spent: number | null
          full_name: string
          has_pets: boolean | null
          id: string
          is_blocked: boolean
          is_pioneer: boolean
          is_smoker: boolean | null
          languages: string[]
          last_name: string | null
          native_languages: string[]
          pioneer_card_dismissed_at: string | null
          pioneer_status: string
          plans_verhinderungspflege: boolean
          postal_code: string | null
          updated_at: string
          user_id: string
          uses_entlastungsbetrag: string
          wizard_completed: boolean
          works_under_30h: boolean
        }[]
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_profile_view_stats: {
        Args: { _sitter_profile_id: string }
        Returns: {
          last_7_days: number
          last_view_at: string
          today: number
          total: number
          yesterday: number
        }[]
      }
      get_sitter_billing_info: {
        Args: { _sitter_profile_ids: string[] }
        Returns: {
          address: string
          city: string
          house_number: string
          postal_code: string
          qualification_category: string
          qualification_description: string
          sitter_profile_id: string
          street: string
          tax_id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_db_migration_actor: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_trusted_db_actor: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      list_profiles_for_admin: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string | null
          billing_status: string
          bio: string | null
          budget_boost_active: boolean | null
          care_level: number | null
          city: string | null
          created_at: string
          external_spent: number | null
          full_name: string
          has_pets: boolean | null
          id: string
          is_blocked: boolean
          is_pioneer: boolean
          is_smoker: boolean | null
          languages: string[]
          last_name: string | null
          native_languages: string[]
          pioneer_card_dismissed_at: string | null
          pioneer_status: string
          plans_verhinderungspflege: boolean
          postal_code: string | null
          updated_at: string
          user_id: string
          uses_entlastungsbetrag: string
          wizard_completed: boolean
          works_under_30h: boolean
        }[]
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      log_audit_event: {
        Args: {
          _action: string
          _metadata?: Json
          _target_id: string
          _target_type: string
        }
        Returns: undefined
      }
      redeem_beta_code: { Args: { _code: string }; Returns: boolean }
      role_from_signup_metadata: {
        Args: { _raw: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      sitter_fuehrungszeugnis_current: {
        Args: { _sitter_profile_id: string }
        Returns: boolean
      }
      sitter_verification_ranking_points: {
        Args: { _sitter_profile_id: string }
        Returns: number
      }
      user_role_write_is_authorized: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      validate_beta_code: { Args: { _code: string }; Returns: boolean }
    }
    Enums: {
      app_role: "eltern" | "fachkraft" | "admin"
      booking_status:
        | "pending"
        | "confirmed"
        | "rejected"
        | "active"
        | "completed"
        | "cancelled"
        | "no_show"
        | "submitted"
      care_need_category:
        | "neurodivergenz"
        | "kognition_entwicklung"
        | "koerper_mobilitaet"
        | "medizinische_begleitung"
        | "sinne_kommunikation"
      care_need_type:
        | "autismus_spektrum"
        | "adhs_ads"
        | "sozial_emotionale_stoerungen"
        | "trisomie_21"
        | "geistige_behinderung"
        | "globale_entwicklungsverzoegerung"
        | "lernbehinderungen"
        | "cerebralparese"
        | "rollstuhl_nutzer"
        | "spina_bifida"
        | "fehlbildungen_dysmelien"
        | "muskelerkrankungen"
        | "epilepsie"
        | "diabetes_typ1"
        | "chronische_erkrankungen"
        | "schwere_allergien"
        | "hoerschaedigung_gehoerlosigkeit"
        | "sehbehinderung_blindheit"
        | "unterstuetzte_kommunikation"
        | "fasd"
        | "tourette"
        | "bindungsstoerung"
        | "autismus_asperger"
        | "autismus_non_speaking"
        | "autismus_pda"
        | "rett_syndrom"
        | "angelman_syndrom"
        | "laehmung"
        | "prothesen_orthesen"
        | "sprachstoerungen"
        | "komplexe_med_beduerfnisse"
        | "autismus_klassisch"
        | "adhs"
        | "ads"
        | "geistige_mild"
        | "geistige_moderat"
        | "geistige_schwer"
        | "geistige_profound"
        | "entwicklungsverzoegerung_sprache"
        | "entwicklungsverzoegerung_motor"
        | "entwicklungsverzoegerung_kognitiv"
        | "emotional_sozial"
        | "angststoerung"
        | "verhaltensaufaelligkeiten"
        | "selektiver_mutismus"
        | "fasd_syndrome"
        | "fasd_partial"
        | "fasd_neurodevelopmental"
        | "tourette_motor"
        | "tourette_vocal"
        | "cerebralparese_spastisch"
        | "cerebralparese_athetotisch"
        | "cerebralparese_ataktisch"
        | "rollstuhl_vollstaendig"
        | "rollstuhl_partial"
        | "rollstuhl_elektro"
        | "laehmung_vollstaendig"
        | "laehmung_teilweise"
        | "laehmung_spastisch"
        | "spina_bifida_offen"
        | "spina_bifida_verborgen"
        | "spina_bifida_hydrozephalus"
        | "muskeldystrophie"
        | "sma"
        | "weitere_muskelerkrankung"
        | "hoerschaedigung_gehoerenlos"
        | "hoerschaedigung_schwerhoerig"
        | "hoerschaedigung_hoergeraete"
        | "hoerschaedigung_ci"
        | "sehbehinderung_blind"
        | "sehbehinderung_hochgradig"
        | "sehbehinderung_funktional"
        | "sehbehinderung_hilfsmittel"
        | "gebaerdensprache"
        | "sprachentwicklung"
        | "dysarthrie"
        | "stottern"
        | "epilepsie_generalisiert"
        | "epilepsie_fokal"
        | "epilepsie_haeufigkeit"
        | "epilepsie_trigger"
        | "diabetes_insulin_pen"
        | "diabetes_insulin_pumpe"
        | "diabetes_monitoring"
        | "allergien_nahrungsmittel"
        | "allergien_medikament"
        | "allergien_anaphylaxie"
        | "asthma_copd"
        | "zystische_fibrose"
        | "herzkrankheit"
        | "weitere_chronisch"
        | "sonde_peg"
        | "beatmung_cpap"
        | "katheter"
        | "wundversorgung"
        | "weitere_medizinisch"
      communication_type: "nonverbal" | "verbal" | "talker" | "gebaerden"
      diagnosis_type:
        | "autismus"
        | "adhs"
        | "down_syndrom"
        | "koerperliche_behinderung"
        | "geistige_behinderung"
        | "sonstige"
      document_status: "pending" | "validated" | "rejected" | "ai_checked"
      specialization_type:
        | "autismus_buddy"
        | "pflege_erfahren"
        | "gebaerdensprache"
        | "rollstuhl"
      time_slot_type: "vormittags" | "nachmittags" | "abends" | "nachts"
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
      app_role: ["eltern", "fachkraft", "admin"],
      booking_status: [
        "pending",
        "confirmed",
        "rejected",
        "active",
        "completed",
        "cancelled",
        "no_show",
        "submitted",
      ],
      care_need_category: [
        "neurodivergenz",
        "kognition_entwicklung",
        "koerper_mobilitaet",
        "medizinische_begleitung",
        "sinne_kommunikation",
      ],
      care_need_type: [
        "autismus_spektrum",
        "adhs_ads",
        "sozial_emotionale_stoerungen",
        "trisomie_21",
        "geistige_behinderung",
        "globale_entwicklungsverzoegerung",
        "lernbehinderungen",
        "cerebralparese",
        "rollstuhl_nutzer",
        "spina_bifida",
        "fehlbildungen_dysmelien",
        "muskelerkrankungen",
        "epilepsie",
        "diabetes_typ1",
        "chronische_erkrankungen",
        "schwere_allergien",
        "hoerschaedigung_gehoerlosigkeit",
        "sehbehinderung_blindheit",
        "unterstuetzte_kommunikation",
        "fasd",
        "tourette",
        "bindungsstoerung",
        "autismus_asperger",
        "autismus_non_speaking",
        "autismus_pda",
        "rett_syndrom",
        "angelman_syndrom",
        "laehmung",
        "prothesen_orthesen",
        "sprachstoerungen",
        "komplexe_med_beduerfnisse",
        "autismus_klassisch",
        "adhs",
        "ads",
        "geistige_mild",
        "geistige_moderat",
        "geistige_schwer",
        "geistige_profound",
        "entwicklungsverzoegerung_sprache",
        "entwicklungsverzoegerung_motor",
        "entwicklungsverzoegerung_kognitiv",
        "emotional_sozial",
        "angststoerung",
        "verhaltensaufaelligkeiten",
        "selektiver_mutismus",
        "fasd_syndrome",
        "fasd_partial",
        "fasd_neurodevelopmental",
        "tourette_motor",
        "tourette_vocal",
        "cerebralparese_spastisch",
        "cerebralparese_athetotisch",
        "cerebralparese_ataktisch",
        "rollstuhl_vollstaendig",
        "rollstuhl_partial",
        "rollstuhl_elektro",
        "laehmung_vollstaendig",
        "laehmung_teilweise",
        "laehmung_spastisch",
        "spina_bifida_offen",
        "spina_bifida_verborgen",
        "spina_bifida_hydrozephalus",
        "muskeldystrophie",
        "sma",
        "weitere_muskelerkrankung",
        "hoerschaedigung_gehoerenlos",
        "hoerschaedigung_schwerhoerig",
        "hoerschaedigung_hoergeraete",
        "hoerschaedigung_ci",
        "sehbehinderung_blind",
        "sehbehinderung_hochgradig",
        "sehbehinderung_funktional",
        "sehbehinderung_hilfsmittel",
        "gebaerdensprache",
        "sprachentwicklung",
        "dysarthrie",
        "stottern",
        "epilepsie_generalisiert",
        "epilepsie_fokal",
        "epilepsie_haeufigkeit",
        "epilepsie_trigger",
        "diabetes_insulin_pen",
        "diabetes_insulin_pumpe",
        "diabetes_monitoring",
        "allergien_nahrungsmittel",
        "allergien_medikament",
        "allergien_anaphylaxie",
        "asthma_copd",
        "zystische_fibrose",
        "herzkrankheit",
        "weitere_chronisch",
        "sonde_peg",
        "beatmung_cpap",
        "katheter",
        "wundversorgung",
        "weitere_medizinisch",
      ],
      communication_type: ["nonverbal", "verbal", "talker", "gebaerden"],
      diagnosis_type: [
        "autismus",
        "adhs",
        "down_syndrom",
        "koerperliche_behinderung",
        "geistige_behinderung",
        "sonstige",
      ],
      document_status: ["pending", "validated", "rejected", "ai_checked"],
      specialization_type: [
        "autismus_buddy",
        "pflege_erfahren",
        "gebaerdensprache",
        "rollstuhl",
      ],
      time_slot_type: ["vormittags", "nachmittags", "abends", "nachts"],
    },
  },
} as const
