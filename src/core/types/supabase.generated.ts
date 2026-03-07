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
    PostgrestVersion: "14.4"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      analysis_jobs: {
        Row: {
          created_at: string
          enqueue_order: number
          episode_id: string | null
          error: Json | null
          estimated_cost_krw: number | null
          finished_at: string | null
          id: string
          input_hash: string | null
          input_params: Json | null
          max_retries: number
          model: string | null
          result: Json | null
          retry_count: number
          started_at: string | null
          status: string
          token_usage: Json | null
          type: string
          user_id: string
          work_id: string
        }
        Insert: {
          created_at?: string
          enqueue_order?: number
          episode_id?: string | null
          error?: Json | null
          estimated_cost_krw?: number | null
          finished_at?: string | null
          id?: string
          input_hash?: string | null
          input_params?: Json | null
          max_retries?: number
          model?: string | null
          result?: Json | null
          retry_count?: number
          started_at?: string | null
          status?: string
          token_usage?: Json | null
          type: string
          user_id: string
          work_id: string
        }
        Update: {
          created_at?: string
          enqueue_order?: number
          episode_id?: string | null
          error?: Json | null
          estimated_cost_krw?: number | null
          finished_at?: string | null
          id?: string
          input_hash?: string | null
          input_params?: Json | null
          max_retries?: number
          model?: string | null
          result?: Json | null
          retry_count?: number
          started_at?: string | null
          status?: string
          token_usage?: Json | null
          type?: string
          user_id?: string
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analysis_jobs_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analysis_jobs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analysis_jobs_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      codex_changelog: {
        Row: {
          change_type: string
          codex_entry_id: string
          confirmed_by_author: boolean
          created_at: string
          episode_id: string | null
          field_name: string | null
          id: string
          new_value: Json | null
          old_value: Json | null
        }
        Insert: {
          change_type: string
          codex_entry_id: string
          confirmed_by_author?: boolean
          created_at?: string
          episode_id?: string | null
          field_name?: string | null
          id?: string
          new_value?: Json | null
          old_value?: Json | null
        }
        Update: {
          change_type?: string
          codex_entry_id?: string
          confirmed_by_author?: boolean
          created_at?: string
          episode_id?: string | null
          field_name?: string | null
          id?: string
          new_value?: Json | null
          old_value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "codex_changelog_codex_entry_id_fkey"
            columns: ["codex_entry_id"]
            isOneToOne: false
            referencedRelation: "codex_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "codex_changelog_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
        ]
      }
      codex_embeddings: {
        Row: {
          codex_entry_id: string
          created_at: string
          embedding: string
          id: string
          text_chunk: string
          work_id: string
        }
        Insert: {
          codex_entry_id: string
          created_at?: string
          embedding: string
          id?: string
          text_chunk: string
          work_id: string
        }
        Update: {
          codex_entry_id?: string
          created_at?: string
          embedding?: string
          id?: string
          text_chunk?: string
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "codex_embeddings_codex_entry_id_fkey"
            columns: ["codex_entry_id"]
            isOneToOne: false
            referencedRelation: "codex_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "codex_embeddings_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      codex_entries: {
        Row: {
          attributes: Json
          category: string
          created_at: string
          description: string | null
          first_episode: number | null
          id: string
          last_episode: number | null
          name: string
          speech_samples: string[]
          status: string
          updated_at: string
          work_id: string
        }
        Insert: {
          attributes?: Json
          category: string
          created_at?: string
          description?: string | null
          first_episode?: number | null
          id?: string
          last_episode?: number | null
          name: string
          speech_samples?: string[]
          status?: string
          updated_at?: string
          work_id: string
        }
        Update: {
          attributes?: Json
          category?: string
          created_at?: string
          description?: string | null
          first_episode?: number | null
          id?: string
          last_episode?: number | null
          name?: string
          speech_samples?: string[]
          status?: string
          updated_at?: string
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "codex_entries_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      codex_entry_links: {
        Row: {
          created_at: string
          description: string | null
          end_episode: number | null
          from_entry_id: string
          id: string
          preset_key: string
          properties: Json
          source: string
          start_episode: number | null
          suggestion_id: string | null
          to_entry_id: string
          updated_at: string
          work_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          end_episode?: number | null
          from_entry_id: string
          id?: string
          preset_key?: string
          properties?: Json
          source: string
          start_episode?: number | null
          suggestion_id?: string | null
          to_entry_id: string
          updated_at?: string
          work_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_episode?: number | null
          from_entry_id?: string
          id?: string
          preset_key?: string
          properties?: Json
          source?: string
          start_episode?: number | null
          suggestion_id?: string | null
          to_entry_id?: string
          updated_at?: string
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "codex_entry_links_from_entry_id_fkey"
            columns: ["from_entry_id"]
            isOneToOne: false
            referencedRelation: "codex_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "codex_entry_links_suggestion_id_fkey"
            columns: ["suggestion_id"]
            isOneToOne: false
            referencedRelation: "codex_suggestions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "codex_entry_links_to_entry_id_fkey"
            columns: ["to_entry_id"]
            isOneToOne: false
            referencedRelation: "codex_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "codex_entry_links_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      codex_suggestions: {
        Row: {
          category: string | null
          created_at: string
          episode_id: string | null
          id: string
          job_id: string | null
          reasoning: string | null
          resolved_at: string | null
          status: string
          suggested_data: Json
          suggestion_type: string
          target_entry_id: string | null
          work_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          episode_id?: string | null
          id?: string
          job_id?: string | null
          reasoning?: string | null
          resolved_at?: string | null
          status?: string
          suggested_data: Json
          suggestion_type: string
          target_entry_id?: string | null
          work_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          episode_id?: string | null
          id?: string
          job_id?: string | null
          reasoning?: string | null
          resolved_at?: string | null
          status?: string
          suggested_data?: Json
          suggestion_type?: string
          target_entry_id?: string | null
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "codex_suggestions_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "codex_suggestions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "analysis_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "codex_suggestions_target_entry_id_fkey"
            columns: ["target_entry_id"]
            isOneToOne: false
            referencedRelation: "codex_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "codex_suggestions_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      contradictions: {
        Row: {
          created_at: string
          description: string
          episode_a_id: string | null
          episode_a_number: number | null
          episode_b_id: string | null
          episode_b_number: number | null
          evidence: Json | null
          id: string
          job_id: string | null
          location_in_text: Json | null
          related_codex_ids: string[]
          resolution_note: string | null
          resolved_at: string | null
          severity: string
          status: string
          type: string
          updated_at: string
          work_id: string
        }
        Insert: {
          created_at?: string
          description: string
          episode_a_id?: string | null
          episode_a_number?: number | null
          episode_b_id?: string | null
          episode_b_number?: number | null
          evidence?: Json | null
          id?: string
          job_id?: string | null
          location_in_text?: Json | null
          related_codex_ids?: string[]
          resolution_note?: string | null
          resolved_at?: string | null
          severity: string
          status?: string
          type: string
          updated_at?: string
          work_id: string
        }
        Update: {
          created_at?: string
          description?: string
          episode_a_id?: string | null
          episode_a_number?: number | null
          episode_b_id?: string | null
          episode_b_number?: number | null
          evidence?: Json | null
          id?: string
          job_id?: string | null
          location_in_text?: Json | null
          related_codex_ids?: string[]
          resolution_note?: string | null
          resolved_at?: string | null
          severity?: string
          status?: string
          type?: string
          updated_at?: string
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contradictions_episode_a_id_fkey"
            columns: ["episode_a_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contradictions_episode_b_id_fkey"
            columns: ["episode_b_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contradictions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "analysis_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contradictions_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      episode_versions: {
        Row: {
          char_count: number
          content_json: Json
          content_text: string
          created_at: string
          episode_id: string
          id: string
          trigger: string | null
          version_no: number
        }
        Insert: {
          char_count?: number
          content_json: Json
          content_text: string
          created_at?: string
          episode_id: string
          id?: string
          trigger?: string | null
          version_no: number
        }
        Update: {
          char_count?: number
          content_json?: Json
          content_text?: string
          created_at?: string
          episode_id?: string
          id?: string
          trigger?: string | null
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "episode_versions_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
        ]
      }
      episodes: {
        Row: {
          char_count: number
          char_count_with_spaces: number
          content_json: Json | null
          content_text: string | null
          created_at: string
          episode_number: number
          episode_type: string
          id: string
          last_snapshot_at: string | null
          status: string
          title: string | null
          updated_at: string
          version: number
          work_id: string
          writing_time_seconds: number
        }
        Insert: {
          char_count?: number
          char_count_with_spaces?: number
          content_json?: Json | null
          content_text?: string | null
          created_at?: string
          episode_number: number
          episode_type?: string
          id?: string
          last_snapshot_at?: string | null
          status?: string
          title?: string | null
          updated_at?: string
          version?: number
          work_id: string
          writing_time_seconds?: number
        }
        Update: {
          char_count?: number
          char_count_with_spaces?: number
          content_json?: Json | null
          content_text?: string | null
          created_at?: string
          episode_number?: number
          episode_type?: string
          id?: string
          last_snapshot_at?: string | null
          status?: string
          title?: string | null
          updated_at?: string
          version?: number
          work_id?: string
          writing_time_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "episodes_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          payload: Json
          read_at: string | null
          title: string
          type: string
          user_id: string
          work_id: string | null
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          payload?: Json
          read_at?: string | null
          title: string
          type: string
          user_id: string
          work_id?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          payload?: Json
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
          work_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "works"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_counters: {
        Row: {
          id: string
          key: string
          updated_at: string
          user_id: string
          value: number
          ym: string
        }
        Insert: {
          id?: string
          key: string
          updated_at?: string
          user_id: string
          value?: number
          ym: string
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string
          user_id?: string
          value?: number
          ym?: string
        }
        Relationships: [
          {
            foreignKeyName: "usage_counters_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          id: string
          name: string | null
          plan: string
          plan_expires_at: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          id: string
          name?: string | null
          plan?: string
          plan_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          plan?: string
          plan_expires_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      works: {
        Row: {
          created_at: string
          genre: string | null
          id: string
          platform: string | null
          settings: Json
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          genre?: string | null
          id?: string
          platform?: string | null
          settings?: Json
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          genre?: string | null
          id?: string
          platform?: string | null
          settings?: Json
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "works_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      array_to_string_immutable: {
        Args: { arr: string[]; sep: string }
        Returns: string
      }
      autosave_episode_for_work: {
        Args: {
          p_char_count: number
          p_char_count_with_spaces: number
          p_client_version: number
          p_content_json: Json
          p_content_text: string
          p_episode_id: string
          p_work_id: string
          p_writing_time_delta_seconds: number
        }
        Returns: {
          result_code: string
          saved_at: string
          version: number
        }[]
      }
      complete_analysis_job: {
        Args: {
          p_estimated_cost_krw?: number
          p_job_id: string
          p_model?: string
          p_result?: Json
          p_started_at: string
          p_token_usage?: Json
        }
        Returns: {
          created_at: string
          enqueue_order: number
          episode_id: string | null
          error: Json | null
          estimated_cost_krw: number | null
          finished_at: string | null
          id: string
          input_hash: string | null
          input_params: Json | null
          max_retries: number
          model: string | null
          result: Json | null
          retry_count: number
          started_at: string | null
          status: string
          token_usage: Json | null
          type: string
          user_id: string
          work_id: string
        }
        SetofOptions: {
          from: "*"
          to: "analysis_jobs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_episode_and_reorder_work_episodes: {
        Args: { p_episode_id: string; p_work_id: string }
        Returns: {
          char_count: number
          char_count_with_spaces: number
          created_at: string
          episode_number: number
          episode_type: string
          id: string
          last_snapshot_at: string
          status: string
          title: string
          updated_at: string
          version: number
          work_id: string
          writing_time_seconds: number
        }[]
      }
      enqueue_analysis_job: {
        Args: {
          p_episode_id?: string
          p_input_hash?: string
          p_input_params?: Json
          p_max_retries?: number
          p_type?: string
          p_user_id: string
          p_work_id: string
        }
        Returns: {
          created_at: string
          enqueue_order: number
          episode_id: string | null
          error: Json | null
          estimated_cost_krw: number | null
          finished_at: string | null
          id: string
          input_hash: string | null
          input_params: Json | null
          max_retries: number
          model: string | null
          result: Json | null
          retry_count: number
          started_at: string | null
          status: string
          token_usage: Json | null
          type: string
          user_id: string
          work_id: string
        }
        SetofOptions: {
          from: "*"
          to: "analysis_jobs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      replace_pending_extract_settings_suggestions_for_episode: {
        Args: {
          p_episode_id: string
          p_job_id: string
          p_suggestions?: Json
          p_work_id: string
        }
        Returns: {
          category: string | null
          created_at: string
          episode_id: string | null
          id: string
          job_id: string | null
          reasoning: string | null
          resolved_at: string | null
          status: string
          suggested_data: Json
          suggestion_type: string
          target_entry_id: string | null
          work_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "codex_suggestions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fail_analysis_job: {
        Args: {
          p_error: Json
          p_job_id: string
          p_retryable?: boolean
          p_started_at: string
        }
        Returns: {
          created_at: string
          enqueue_order: number
          episode_id: string | null
          error: Json | null
          estimated_cost_krw: number | null
          finished_at: string | null
          id: string
          input_hash: string | null
          input_params: Json | null
          max_retries: number
          model: string | null
          result: Json | null
          retry_count: number
          started_at: string | null
          status: string
          token_usage: Json | null
          type: string
          user_id: string
          work_id: string
        }
        SetofOptions: {
          from: "*"
          to: "analysis_jobs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_episode_stats_by_work_ids: {
        Args: { input_work_ids: string[] }
        Returns: {
          char_count: number
          episode_count: number
          work_id: string
        }[]
      }
      get_episode_status_breakdown_by_work_ids: {
        Args: { input_work_ids: string[] }
        Returns: {
          episode_count: number
          status: string
          work_id: string
        }[]
      }
      jsonb_to_text_immutable: { Args: { val: Json }; Returns: string }
      reorder_work_episodes: {
        Args: { p_episode_ids: string[]; p_work_id: string }
        Returns: {
          char_count: number
          char_count_with_spaces: number
          content_json: Json | null
          content_text: string | null
          created_at: string
          episode_number: number
          episode_type: string
          id: string
          last_snapshot_at: string | null
          status: string
          title: string | null
          updated_at: string
          version: number
          work_id: string
          writing_time_seconds: number
        }[]
        SetofOptions: {
          from: "*"
          to: "episodes"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      reserve_analysis_jobs: {
        Args: { p_batch_size?: number; p_timeout_seconds?: number }
        Returns: {
          created_at: string
          enqueue_order: number
          episode_id: string | null
          error: Json | null
          estimated_cost_krw: number | null
          finished_at: string | null
          id: string
          input_hash: string | null
          input_params: Json | null
          max_retries: number
          model: string | null
          result: Json | null
          retry_count: number
          started_at: string | null
          status: string
          token_usage: Json | null
          type: string
          user_id: string
          work_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "analysis_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_codex_entries_by_vector_for_work: {
        Args: {
          input_category?: string
          input_limit?: number
          input_query_embedding: string
          input_status?: string
          input_threshold?: number
          input_work_id: string
        }
        Returns: {
          attributes: Json
          category: string
          created_at: string
          description: string
          first_episode: number
          id: string
          last_episode: number
          match_source: string
          name: string
          relevance_score: number
          speech_samples: string[]
          status: string
          updated_at: string
          work_id: string
        }[]
      }
      search_codex_entries_for_work: {
        Args: {
          input_category?: string
          input_limit?: number
          input_query: string
          input_sort_ascending?: boolean
          input_sort_key?: string
          input_status?: string
          input_work_id: string
        }
        Returns: {
          attributes: Json
          category: string
          created_at: string
          description: string | null
          first_episode: number | null
          id: string
          last_episode: number | null
          name: string
          speech_samples: string[]
          status: string
          updated_at: string
          work_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "codex_entries"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_codex_entries_hybrid_for_work: {
        Args: {
          input_category?: string
          input_keyword_query: string
          input_limit?: number
          input_query_embedding: string
          input_status?: string
          input_threshold?: number
          input_work_id: string
        }
        Returns: {
          attributes: Json
          category: string
          created_at: string
          description: string
          first_episode: number
          id: string
          last_episode: number
          match_source: string
          name: string
          relevance_score: number
          speech_samples: string[]
          status: string
          updated_at: string
          work_id: string
        }[]
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      upsert_codex_embedding_for_entry_if_fresh: {
        Args: {
          input_codex_entry_id: string
          input_embedding: string
          input_expected_entry_updated_at: string
          input_text_chunk: string
          input_work_id: string
        }
        Returns: boolean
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
