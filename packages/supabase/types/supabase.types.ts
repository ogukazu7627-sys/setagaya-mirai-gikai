export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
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
      bill_contents: {
        Row: {
          bill_id: string
          content: string
          created_at: string
          difficulty_level: Database["public"]["Enums"]["difficulty_level_enum"]
          id: string
          summary: string
          title: string
          updated_at: string
        }
        Insert: {
          bill_id: string
          content: string
          created_at?: string
          difficulty_level: Database["public"]["Enums"]["difficulty_level_enum"]
          id?: string
          summary: string
          title: string
          updated_at?: string
        }
        Update: {
          bill_id?: string
          content?: string
          created_at?: string
          difficulty_level?: Database["public"]["Enums"]["difficulty_level_enum"]
          id?: string
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bill_contents_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      bill_seo_generation_events: {
        Row: {
          bill_id: string
          cost_usd: number
          created_at: string
          error_message: string | null
          id: string
          input_tokens: number
          model: string
          output_tokens: number
          source_hash: string
          success: boolean
          total_tokens: number
        }
        Insert: {
          bill_id: string
          cost_usd?: number
          created_at?: string
          error_message?: string | null
          id?: string
          input_tokens?: number
          model: string
          output_tokens?: number
          source_hash: string
          success: boolean
          total_tokens?: number
        }
        Update: {
          bill_id?: string
          cost_usd?: number
          created_at?: string
          error_message?: string | null
          id?: string
          input_tokens?: number
          model?: string
          output_tokens?: number
          source_hash?: string
          success?: boolean
          total_tokens?: number
        }
        Relationships: [
          {
            foreignKeyName: "bill_seo_generation_events_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      bill_seo_profiles: {
        Row: {
          bill_id: string
          created_at: string
          generated_at: string | null
          generation_started_at: string | null
          last_error: string | null
          model: string | null
          seo_description: string | null
          seo_keywords: string[]
          seo_title: string | null
          source_hash: string | null
          status: string
          updated_at: string
        }
        Insert: {
          bill_id: string
          created_at?: string
          generated_at?: string | null
          generation_started_at?: string | null
          last_error?: string | null
          model?: string | null
          seo_description?: string | null
          seo_keywords?: string[]
          seo_title?: string | null
          source_hash?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          bill_id?: string
          created_at?: string
          generated_at?: string | null
          generation_started_at?: string | null
          last_error?: string | null
          model?: string | null
          seo_description?: string | null
          seo_keywords?: string[]
          seo_title?: string | null
          source_hash?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bill_seo_profiles_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: true
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      bills: {
        Row: {
          created_at: string
          diet_session_id: string | null
          id: string
          interview_enabled: boolean
          is_featured: boolean
          is_review_completed: boolean
          item_type: Database["public"]["Enums"]["bill_item_type"]
          knowledge_source: string | null
          major_category: string | null
          name: string
          originating_house: Database["public"]["Enums"]["house_enum"]
          publication_category: Database["public"]["Enums"]["bill_publication_category"]
          publish_status: Database["public"]["Enums"]["bill_publish_status"]
          publish_status_order: number | null
          published_at: string | null
          share_thumbnail_url: string | null
          shugiin_url: string | null
          slug: string | null
          sources: Json
          status: Database["public"]["Enums"]["bill_status_enum"]
          status_label: string | null
          status_note: string | null
          status_order: number | null
          submitted_date: string | null
          thumbnail_url: string | null
          updated_at: string
          use_knowledge_source_in_chat: boolean
        }
        Insert: {
          created_at?: string
          diet_session_id?: string | null
          id?: string
          interview_enabled?: boolean
          is_featured?: boolean
          is_review_completed?: boolean
          item_type?: Database["public"]["Enums"]["bill_item_type"]
          knowledge_source?: string | null
          major_category?: string | null
          name: string
          originating_house: Database["public"]["Enums"]["house_enum"]
          publication_category?: Database["public"]["Enums"]["bill_publication_category"]
          publish_status?: Database["public"]["Enums"]["bill_publish_status"]
          publish_status_order?: number | null
          published_at?: string | null
          share_thumbnail_url?: string | null
          shugiin_url?: string | null
          slug?: string | null
          sources?: Json
          status: Database["public"]["Enums"]["bill_status_enum"]
          status_label?: string | null
          status_note?: string | null
          status_order?: number | null
          submitted_date?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          use_knowledge_source_in_chat?: boolean
        }
        Update: {
          created_at?: string
          diet_session_id?: string | null
          id?: string
          interview_enabled?: boolean
          is_featured?: boolean
          is_review_completed?: boolean
          item_type?: Database["public"]["Enums"]["bill_item_type"]
          knowledge_source?: string | null
          major_category?: string | null
          name?: string
          originating_house?: Database["public"]["Enums"]["house_enum"]
          publication_category?: Database["public"]["Enums"]["bill_publication_category"]
          publish_status?: Database["public"]["Enums"]["bill_publish_status"]
          publish_status_order?: number | null
          published_at?: string | null
          share_thumbnail_url?: string | null
          shugiin_url?: string | null
          slug?: string | null
          sources?: Json
          status?: Database["public"]["Enums"]["bill_status_enum"]
          status_label?: string | null
          status_note?: string | null
          status_order?: number | null
          submitted_date?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          use_knowledge_source_in_chat?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "bills_diet_session_id_fkey"
            columns: ["diet_session_id"]
            isOneToOne: false
            referencedRelation: "diet_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      bills_tags: {
        Row: {
          bill_id: string
          created_at: string
          tag_id: string
        }
        Insert: {
          bill_id: string
          created_at?: string
          tag_id: string
        }
        Update: {
          bill_id?: string
          created_at?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bills_tags_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bills_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_categories: {
        Row: {
          id: string
          name: string
          short_description: string
          slug: string
          sort_order: number
          status: string
        }
        Insert: {
          id?: string
          name: string
          short_description: string
          slug: string
          sort_order: number
          status?: string
        }
        Update: {
          id?: string
          name?: string
          short_description?: string
          slug?: string
          sort_order?: number
          status?: string
        }
        Relationships: []
      }
      budget_datasets: {
        Row: {
          activated_at: string | null
          archived_at: string | null
          budget_type: string
          currency_unit: string
          fiscal_year: number
          id: string
          import_summary_json: Json
          imported_at: string
          manifest_json: Json
          manifest_sha256: string
          schema_version: string
          status: string
          validation_status: string
        }
        Insert: {
          activated_at?: string | null
          archived_at?: string | null
          budget_type: string
          currency_unit: string
          fiscal_year: number
          id?: string
          import_summary_json: Json
          imported_at?: string
          manifest_json: Json
          manifest_sha256: string
          schema_version: string
          status?: string
          validation_status?: string
        }
        Update: {
          activated_at?: string | null
          archived_at?: string | null
          budget_type?: string
          currency_unit?: string
          fiscal_year?: number
          id?: string
          import_summary_json?: Json
          imported_at?: string
          manifest_json?: Json
          manifest_sha256?: string
          schema_version?: string
          status?: string
          validation_status?: string
        }
        Relationships: []
      }
      budget_item_sections: {
        Row: {
          amount_thousand_yen: number
          budget_item_key: string
          dataset_id: string
          scope: string
          section_id: string
          setsu_code: string
          setsu_name: string
          source_reference: Json
        }
        Insert: {
          amount_thousand_yen: number
          budget_item_key: string
          dataset_id: string
          scope: string
          section_id: string
          setsu_code: string
          setsu_name: string
          source_reference: Json
        }
        Update: {
          amount_thousand_yen?: number
          budget_item_key?: string
          dataset_id?: string
          scope?: string
          section_id?: string
          setsu_code?: string
          setsu_name?: string
          source_reference?: Json
        }
        Relationships: [
          {
            foreignKeyName: "budget_item_sections_budget_item_fkey"
            columns: ["dataset_id", "budget_item_key"]
            isOneToOne: false
            referencedRelation: "budget_items"
            referencedColumns: ["dataset_id", "budget_item_key"]
          },
        ]
      }
      budget_items: {
        Row: {
          account_code: string
          account_name: string
          amount_thousand_yen: number
          budget_item_key: string
          budget_side: string
          data_availability: Json
          dataset_id: string
          fiscal_year: number
          is_zero_amount: boolean
          kan_code: string
          kan_name: string
          kou_code: string
          kou_name: string
          moku_code: string
          moku_name: string
          source_references: Json
          validation_status: string
        }
        Insert: {
          account_code: string
          account_name: string
          amount_thousand_yen: number
          budget_item_key: string
          budget_side: string
          data_availability: Json
          dataset_id: string
          fiscal_year: number
          is_zero_amount: boolean
          kan_code: string
          kan_name: string
          kou_code: string
          kou_name: string
          moku_code: string
          moku_name: string
          source_references: Json
          validation_status: string
        }
        Update: {
          account_code?: string
          account_name?: string
          amount_thousand_yen?: number
          budget_item_key?: string
          budget_side?: string
          data_availability?: Json
          dataset_id?: string
          fiscal_year?: number
          is_zero_amount?: boolean
          kan_code?: string
          kan_name?: string
          kou_code?: string
          kou_name?: string
          moku_code?: string
          moku_name?: string
          source_references?: Json
          validation_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_items_dataset_id_fkey"
            columns: ["dataset_id"]
            isOneToOne: false
            referencedRelation: "budget_datasets"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_program_identities: {
        Row: {
          account_code: string
          account_name: string
          amount_thousand_yen: number
          budget_item_key: string
          budget_program_identity_id: string
          budget_side: string
          dataset_id: string
          department_display_name: string
          display_program_name: string
          fiscal_year: number
          has_public_identity_resolution: boolean
          is_zero_amount: boolean
          kan_code: string
          kan_name: string
          kou_code: string
          kou_name: string
          member_group_count: number
          member_program_count: number
          moku_code: string
          moku_name: string
          related_revenue_count: number
          source_type: string
        }
        Insert: {
          account_code: string
          account_name: string
          amount_thousand_yen: number
          budget_item_key: string
          budget_program_identity_id: string
          budget_side: string
          dataset_id: string
          department_display_name: string
          display_program_name: string
          fiscal_year: number
          has_public_identity_resolution: boolean
          is_zero_amount: boolean
          kan_code: string
          kan_name: string
          kou_code: string
          kou_name: string
          member_group_count: number
          member_program_count: number
          moku_code: string
          moku_name: string
          related_revenue_count: number
          source_type: string
        }
        Update: {
          account_code?: string
          account_name?: string
          amount_thousand_yen?: number
          budget_item_key?: string
          budget_program_identity_id?: string
          budget_side?: string
          dataset_id?: string
          department_display_name?: string
          display_program_name?: string
          fiscal_year?: number
          has_public_identity_resolution?: boolean
          is_zero_amount?: boolean
          kan_code?: string
          kan_name?: string
          kou_code?: string
          kou_name?: string
          member_group_count?: number
          member_program_count?: number
          moku_code?: string
          moku_name?: string
          related_revenue_count?: number
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_program_identities_budget_item_fkey"
            columns: ["dataset_id", "budget_item_key"]
            isOneToOne: false
            referencedRelation: "budget_items"
            referencedColumns: ["dataset_id", "budget_item_key"]
          },
        ]
      }
      budget_programs: {
        Row: {
          account_code: string
          account_name: string
          amount_thousand_yen: number
          budget_item_key: string
          budget_program_identity_id: string
          budget_program_name: string
          budget_side: string
          dataset_id: string
          department_display_name: string
          detail_program_name: string
          fiscal_year: number
          is_zero_amount: boolean
          kan_code: string
          kan_name: string
          kou_code: string
          kou_name: string
          major_program_name: string
          moku_code: string
          moku_name: string
          program_id: string
          source_file: string
          source_row_number: number
          source_type: string
        }
        Insert: {
          account_code: string
          account_name: string
          amount_thousand_yen: number
          budget_item_key: string
          budget_program_identity_id: string
          budget_program_name: string
          budget_side: string
          dataset_id: string
          department_display_name: string
          detail_program_name: string
          fiscal_year: number
          is_zero_amount: boolean
          kan_code: string
          kan_name: string
          kou_code: string
          kou_name: string
          major_program_name: string
          moku_code: string
          moku_name: string
          program_id: string
          source_file: string
          source_row_number: number
          source_type: string
        }
        Update: {
          account_code?: string
          account_name?: string
          amount_thousand_yen?: number
          budget_item_key?: string
          budget_program_identity_id?: string
          budget_program_name?: string
          budget_side?: string
          dataset_id?: string
          department_display_name?: string
          detail_program_name?: string
          fiscal_year?: number
          is_zero_amount?: boolean
          kan_code?: string
          kan_name?: string
          kou_code?: string
          kou_name?: string
          major_program_name?: string
          moku_code?: string
          moku_name?: string
          program_id?: string
          source_file?: string
          source_row_number?: number
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_programs_identity_item_fkey"
            columns: [
              "dataset_id",
              "budget_program_identity_id",
              "budget_item_key",
            ]
            isOneToOne: false
            referencedRelation: "budget_program_identities"
            referencedColumns: [
              "dataset_id",
              "budget_program_identity_id",
              "budget_item_key",
            ]
          },
        ]
      }
      budget_revenue_allocations: {
        Row: {
          allocation_amount_thousand_yen: number | null
          allocation_link_id: string
          amount_attribution_status: string
          candidate_target_group_count: number
          dataset_id: string
          relation_type: string
          revenue_detail_id: string
          source_reference: Json
          target_account_code: string
          target_budget_book_page: number
          target_budget_item_key: string
          target_budget_program_group_id: string | null
          target_budget_program_identity_id: string
          target_program_name: string
          target_resolution_level: string
        }
        Insert: {
          allocation_amount_thousand_yen?: number | null
          allocation_link_id: string
          amount_attribution_status: string
          candidate_target_group_count: number
          dataset_id: string
          relation_type: string
          revenue_detail_id: string
          source_reference: Json
          target_account_code: string
          target_budget_book_page: number
          target_budget_item_key: string
          target_budget_program_group_id?: string | null
          target_budget_program_identity_id: string
          target_program_name: string
          target_resolution_level: string
        }
        Update: {
          allocation_amount_thousand_yen?: number | null
          allocation_link_id?: string
          amount_attribution_status?: string
          candidate_target_group_count?: number
          dataset_id?: string
          relation_type?: string
          revenue_detail_id?: string
          source_reference?: Json
          target_account_code?: string
          target_budget_book_page?: number
          target_budget_item_key?: string
          target_budget_program_group_id?: string | null
          target_budget_program_identity_id?: string
          target_program_name?: string
          target_resolution_level?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_revenue_allocations_detail_fkey"
            columns: ["dataset_id", "revenue_detail_id"]
            isOneToOne: false
            referencedRelation: "budget_revenue_details"
            referencedColumns: ["dataset_id", "revenue_detail_id"]
          },
          {
            foreignKeyName: "budget_revenue_allocations_identity_item_fkey"
            columns: [
              "dataset_id",
              "target_budget_program_identity_id",
              "target_budget_item_key",
            ]
            isOneToOne: false
            referencedRelation: "budget_program_identities"
            referencedColumns: [
              "dataset_id",
              "budget_program_identity_id",
              "budget_item_key",
            ]
          },
        ]
      }
      budget_revenue_details: {
        Row: {
          account_code: string
          account_name: string
          budget_side: string
          current_amount_thousand_yen: number
          dataset_id: string
          department_display_name: string
          diff_amount_thousand_yen: number
          fiscal_year: number
          funding_nature: string
          is_zero_amount: boolean
          kan_code: string
          kan_name: string
          kou_code: string
          kou_name: string
          moku_code: string
          moku_name: string
          previous_amount_thousand_yen: number
          related_program_count: number
          revenue_detail_id: string
          revenue_item_key: string
          revenue_section_id: string
          saisetsu_code: string
          saisetsu_name: string
          setsu_code: string
          setsu_name: string
          source_file: string
          source_funding_category_name: string
          source_row_number: number
          source_type: string
        }
        Insert: {
          account_code: string
          account_name: string
          budget_side: string
          current_amount_thousand_yen: number
          dataset_id: string
          department_display_name: string
          diff_amount_thousand_yen: number
          fiscal_year: number
          funding_nature: string
          is_zero_amount: boolean
          kan_code: string
          kan_name: string
          kou_code: string
          kou_name: string
          moku_code: string
          moku_name: string
          previous_amount_thousand_yen: number
          related_program_count: number
          revenue_detail_id: string
          revenue_item_key: string
          revenue_section_id: string
          saisetsu_code: string
          saisetsu_name: string
          setsu_code: string
          setsu_name: string
          source_file: string
          source_funding_category_name: string
          source_row_number: number
          source_type: string
        }
        Update: {
          account_code?: string
          account_name?: string
          budget_side?: string
          current_amount_thousand_yen?: number
          dataset_id?: string
          department_display_name?: string
          diff_amount_thousand_yen?: number
          fiscal_year?: number
          funding_nature?: string
          is_zero_amount?: boolean
          kan_code?: string
          kan_name?: string
          kou_code?: string
          kou_name?: string
          moku_code?: string
          moku_name?: string
          previous_amount_thousand_yen?: number
          related_program_count?: number
          revenue_detail_id?: string
          revenue_item_key?: string
          revenue_section_id?: string
          saisetsu_code?: string
          saisetsu_name?: string
          setsu_code?: string
          setsu_name?: string
          source_file?: string
          source_funding_category_name?: string
          source_row_number?: number
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_revenue_details_section_item_fkey"
            columns: ["dataset_id", "revenue_section_id", "revenue_item_key"]
            isOneToOne: false
            referencedRelation: "budget_revenue_sections"
            referencedColumns: [
              "dataset_id",
              "revenue_section_id",
              "revenue_item_key",
            ]
          },
        ]
      }
      budget_revenue_items: {
        Row: {
          account_code: string
          account_name: string
          budget_side: string
          current_amount_thousand_yen: number
          data_availability: Json
          dataset_id: string
          diff_amount_thousand_yen: number
          fiscal_year: number
          general_revenue_thousand_yen: number
          is_zero_amount: boolean
          kan_code: string
          kan_name: string
          kou_code: string
          kou_name: string
          moku_code: string
          moku_name: string
          previous_amount_thousand_yen: number
          revenue_item_key: string
          revenue_source_display: Json
          source_references: Json
          special_account_revenue_thousand_yen: number
          specific_revenue_thousand_yen: number
          validation_status: string
        }
        Insert: {
          account_code: string
          account_name: string
          budget_side: string
          current_amount_thousand_yen: number
          data_availability: Json
          dataset_id: string
          diff_amount_thousand_yen: number
          fiscal_year: number
          general_revenue_thousand_yen: number
          is_zero_amount: boolean
          kan_code: string
          kan_name: string
          kou_code: string
          kou_name: string
          moku_code: string
          moku_name: string
          previous_amount_thousand_yen: number
          revenue_item_key: string
          revenue_source_display: Json
          source_references: Json
          special_account_revenue_thousand_yen: number
          specific_revenue_thousand_yen: number
          validation_status: string
        }
        Update: {
          account_code?: string
          account_name?: string
          budget_side?: string
          current_amount_thousand_yen?: number
          data_availability?: Json
          dataset_id?: string
          diff_amount_thousand_yen?: number
          fiscal_year?: number
          general_revenue_thousand_yen?: number
          is_zero_amount?: boolean
          kan_code?: string
          kan_name?: string
          kou_code?: string
          kou_name?: string
          moku_code?: string
          moku_name?: string
          previous_amount_thousand_yen?: number
          revenue_item_key?: string
          revenue_source_display?: Json
          source_references?: Json
          special_account_revenue_thousand_yen?: number
          specific_revenue_thousand_yen?: number
          validation_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_revenue_items_dataset_id_fkey"
            columns: ["dataset_id"]
            isOneToOne: false
            referencedRelation: "budget_datasets"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_revenue_sections: {
        Row: {
          current_amount_thousand_yen: number
          dataset_id: string
          detail_count: number
          diff_amount_thousand_yen: number
          previous_amount_thousand_yen: number
          revenue_item_key: string
          revenue_section_id: string
          setsu_code: string
          setsu_name: string
          source_reference: Json
          validation_status: string
        }
        Insert: {
          current_amount_thousand_yen: number
          dataset_id: string
          detail_count: number
          diff_amount_thousand_yen: number
          previous_amount_thousand_yen: number
          revenue_item_key: string
          revenue_section_id: string
          setsu_code: string
          setsu_name: string
          source_reference: Json
          validation_status: string
        }
        Update: {
          current_amount_thousand_yen?: number
          dataset_id?: string
          detail_count?: number
          diff_amount_thousand_yen?: number
          previous_amount_thousand_yen?: number
          revenue_item_key?: string
          revenue_section_id?: string
          setsu_code?: string
          setsu_name?: string
          source_reference?: Json
          validation_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_revenue_sections_item_fkey"
            columns: ["dataset_id", "revenue_item_key"]
            isOneToOne: false
            referencedRelation: "budget_revenue_items"
            referencedColumns: ["dataset_id", "revenue_item_key"]
          },
        ]
      }
      budget_source_documents: {
        Row: {
          dataset_id: string
          fiscal_year: number
          note: string
          official_url: string | null
          sha256: string | null
          source_file: string
          source_type: string
          storage_object_path: string | null
        }
        Insert: {
          dataset_id: string
          fiscal_year: number
          note: string
          official_url?: string | null
          sha256?: string | null
          source_file: string
          source_type: string
          storage_object_path?: string | null
        }
        Update: {
          dataset_id?: string
          fiscal_year?: number
          note?: string
          official_url?: string | null
          sha256?: string | null
          source_file?: string
          source_type?: string
          storage_object_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "budget_source_documents_dataset_id_fkey"
            columns: ["dataset_id"]
            isOneToOne: false
            referencedRelation: "budget_datasets"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_topic_categories: {
        Row: {
          category_id: string
          is_primary: boolean
          relevance_weight: number
          topic_id: string
        }
        Insert: {
          category_id: string
          is_primary?: boolean
          relevance_weight?: number
          topic_id: string
        }
        Update: {
          category_id?: string
          is_primary?: boolean
          relevance_weight?: number
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_topic_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "budget_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budget_topic_categories_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "budget_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_topic_programs: {
        Row: {
          budget_program_identity_id: string
          dataset_id: string
          evidence_fields: Json
          evidence_level: string
          evidence_source_url: string | null
          explanation: string
          relation_type: string
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          topic_id: string
        }
        Insert: {
          budget_program_identity_id: string
          dataset_id: string
          evidence_fields?: Json
          evidence_level: string
          evidence_source_url?: string | null
          explanation?: string
          relation_type: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          topic_id: string
        }
        Update: {
          budget_program_identity_id?: string
          dataset_id?: string
          evidence_fields?: Json
          evidence_level?: string
          evidence_source_url?: string | null
          explanation?: string
          relation_type?: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_topic_programs_identity_fkey"
            columns: ["dataset_id", "budget_program_identity_id"]
            isOneToOne: false
            referencedRelation: "budget_program_identities"
            referencedColumns: [
              "dataset_id",
              "budget_program_identity_id",
            ]
          },
          {
            foreignKeyName: "budget_topic_programs_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "budget_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_topics: {
        Row: {
          editorial_note: string
          id: string
          name: string
          short_description: string
          slug: string
          status: string
          topic_kind: string
        }
        Insert: {
          editorial_note?: string
          id?: string
          name: string
          short_description?: string
          slug: string
          status?: string
          topic_kind: string
        }
        Update: {
          editorial_note?: string
          id?: string
          name?: string
          short_description?: string
          slug?: string
          status?: string
          topic_kind?: string
        }
        Relationships: []
      }
      chat_usage_events: {
        Row: {
          cost_usd: number
          created_at: string
          id: string
          input_tokens: number
          metadata: Json | null
          model: string
          occurred_at: string
          output_tokens: number
          prompt_name: string | null
          session_id: string | null
          total_tokens: number
          user_id: string
        }
        Insert: {
          cost_usd?: number
          created_at?: string
          id?: string
          input_tokens?: number
          metadata?: Json | null
          model: string
          occurred_at?: string
          output_tokens?: number
          prompt_name?: string | null
          session_id?: string | null
          total_tokens?: number
          user_id: string
        }
        Update: {
          cost_usd?: number
          created_at?: string
          id?: string
          input_tokens?: number
          metadata?: Json | null
          model?: string
          occurred_at?: string
          output_tokens?: number
          prompt_name?: string | null
          session_id?: string | null
          total_tokens?: number
          user_id?: string
        }
        Relationships: []
      }
      chat_message_events: {
        Row: {
          bill_id: string | null
          block_reason: string | null
          created_at: string
          difficulty_level: Database["public"]["Enums"]["difficulty_level_enum"] | null
          id: string
          message: string
          metadata: Json | null
          occurred_at: string
          page_type: string
          scope_status: "allowed" | "blocked"
          session_id: string | null
          user_id: string
        }
        Insert: {
          bill_id?: string | null
          block_reason?: string | null
          created_at?: string
          difficulty_level?: Database["public"]["Enums"]["difficulty_level_enum"] | null
          id?: string
          message: string
          metadata?: Json | null
          occurred_at?: string
          page_type?: string
          scope_status?: "allowed" | "blocked"
          session_id?: string | null
          user_id: string
        }
        Update: {
          bill_id?: string | null
          block_reason?: string | null
          created_at?: string
          difficulty_level?: Database["public"]["Enums"]["difficulty_level_enum"] | null
          id?: string
          message?: string
          metadata?: Json | null
          occurred_at?: string
          page_type?: string
          scope_status?: "allowed" | "blocked"
          session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_message_events_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      chats: {
        Row: {
          bill_id: string
          created_at: string
          id: string
          message: string
          role: Database["public"]["Enums"]["chat_role_enum"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          bill_id: string
          created_at?: string
          id?: string
          message: string
          role: Database["public"]["Enums"]["chat_role_enum"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          bill_id?: string
          created_at?: string
          id?: string
          message?: string
          role?: Database["public"]["Enums"]["chat_role_enum"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chats_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      committees: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          normalized_name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          normalized_name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          normalized_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      committee_councilors: {
        Row: {
          committee_id: string
          councilor_id: string
          created_at: string
          role: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          committee_id: string
          councilor_id: string
          created_at?: string
          role?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          committee_id?: string
          councilor_id?: string
          created_at?: string
          role?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "committee_councilors_committee_id_fkey"
            columns: ["committee_id"]
            isOneToOne: false
            referencedRelation: "committees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "committee_councilors_councilor_id_fkey"
            columns: ["councilor_id"]
            isOneToOne: false
            referencedRelation: "councilors"
            referencedColumns: ["id"]
          },
        ]
      }
      council_search_chunks: {
        Row: {
          bill_id: string
          chunk_key: string
          chunk_kind: Database["public"]["Enums"]["council_search_chunk_kind"]
          committee_name: string | null
          content: string
          content_hash: string
          councilor_id: string | null
          councilor_name: string | null
          created_at: string
          diet_session_id: string
          embedding: string
          embedding_model: string
          heading: string | null
          id: string
          indexed_at: string
          item_type: Database["public"]["Enums"]["bill_item_type"]
          major_category: string | null
          normalized_content: string
          updated_at: string
        }
        Insert: {
          bill_id: string
          chunk_key: string
          chunk_kind: Database["public"]["Enums"]["council_search_chunk_kind"]
          committee_name?: string | null
          content: string
          content_hash: string
          councilor_id?: string | null
          councilor_name?: string | null
          created_at?: string
          diet_session_id: string
          embedding: string
          embedding_model: string
          heading?: string | null
          id?: string
          indexed_at?: string
          item_type: Database["public"]["Enums"]["bill_item_type"]
          major_category?: string | null
          normalized_content: string
          updated_at?: string
        }
        Update: {
          bill_id?: string
          chunk_key?: string
          chunk_kind?: Database["public"]["Enums"]["council_search_chunk_kind"]
          committee_name?: string | null
          content?: string
          content_hash?: string
          councilor_id?: string | null
          councilor_name?: string | null
          created_at?: string
          diet_session_id?: string
          embedding?: string
          embedding_model?: string
          heading?: string | null
          id?: string
          indexed_at?: string
          item_type?: Database["public"]["Enums"]["bill_item_type"]
          major_category?: string | null
          normalized_content?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "council_search_chunks_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "council_search_chunks_councilor_id_fkey"
            columns: ["councilor_id"]
            isOneToOne: false
            referencedRelation: "councilors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "council_search_chunks_diet_session_id_fkey"
            columns: ["diet_session_id"]
            isOneToOne: false
            referencedRelation: "diet_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      council_search_index_jobs: {
        Row: {
          attempt_count: number
          available_at: string
          bill_id: string
          last_error: string | null
          locked_at: string | null
          requested_at: string
          status: string
          updated_at: string
        }
        Insert: {
          attempt_count?: number
          available_at?: string
          bill_id: string
          last_error?: string | null
          locked_at?: string | null
          requested_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          available_at?: string
          bill_id?: string
          last_error?: string | null
          locked_at?: string | null
          requested_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "council_search_index_jobs_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: true
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      councilor_bill_statements: {
        Row: {
          bill_id: string
          content_md: string
          content_text: string
          councilor_id: string | null
          councilor_name: string
          created_at: string
          difficulty_level: Database["public"]["Enums"]["difficulty_level_enum"]
          id: string
          party_or_group: string | null
          raw_heading: string
          statement_index: number
          updated_at: string
        }
        Insert: {
          bill_id: string
          content_md: string
          content_text: string
          councilor_id?: string | null
          councilor_name: string
          created_at?: string
          difficulty_level?: Database["public"]["Enums"]["difficulty_level_enum"]
          id?: string
          party_or_group?: string | null
          raw_heading: string
          statement_index: number
          updated_at?: string
        }
        Update: {
          bill_id?: string
          content_md?: string
          content_text?: string
          councilor_id?: string | null
          councilor_name?: string
          created_at?: string
          difficulty_level?: Database["public"]["Enums"]["difficulty_level_enum"]
          id?: string
          party_or_group?: string | null
          raw_heading?: string
          statement_index?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "councilor_bill_statements_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "councilor_bill_statements_councilor_id_fkey"
            columns: ["councilor_id"]
            isOneToOne: false
            referencedRelation: "councilors"
            referencedColumns: ["id"]
          },
        ]
      }
      councilor_contacts: {
        Row: {
          councilor_id: string
          created_at: string
          email: string | null
          is_delivery_enabled: boolean
          notes: string | null
          updated_at: string
        }
        Insert: {
          councilor_id: string
          created_at?: string
          email?: string | null
          is_delivery_enabled?: boolean
          notes?: string | null
          updated_at?: string
        }
        Update: {
          councilor_id?: string
          created_at?: string
          email?: string | null
          is_delivery_enabled?: boolean
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "councilor_contacts_councilor_id_fkey"
            columns: ["councilor_id"]
            isOneToOne: true
            referencedRelation: "councilors"
            referencedColumns: ["id"]
          },
        ]
      }
      councilor_digest_batch_items: {
        Row: {
          batch_id: string
          created_at: string
          recipient_id: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          recipient_id: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "councilor_digest_batch_items_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "councilor_digest_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "councilor_digest_batch_items_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: true
            referencedRelation: "interview_report_recipients"
            referencedColumns: ["id"]
          },
        ]
      }
      councilor_digest_batches: {
        Row: {
          body: string
          councilor_id: string
          created_at: string
          id: string
          marked_sent_at: string | null
          period_end: string | null
          period_start: string | null
          status: string
          subject: string
          updated_at: string
        }
        Insert: {
          body: string
          councilor_id: string
          created_at?: string
          id?: string
          marked_sent_at?: string | null
          period_end?: string | null
          period_start?: string | null
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          body?: string
          councilor_id?: string
          created_at?: string
          id?: string
          marked_sent_at?: string | null
          period_end?: string | null
          period_start?: string | null
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "councilor_digest_batches_councilor_id_fkey"
            columns: ["councilor_id"]
            isOneToOne: false
            referencedRelation: "councilors"
            referencedColumns: ["id"]
          },
        ]
      }
      councilor_x_posts: {
        Row: {
          councilor_id: string
          created_at: string
          post_id: string
          post_type: string
          post_url: string
          posted_at: string
          updated_at: string
        }
        Insert: {
          councilor_id: string
          created_at?: string
          post_id: string
          post_type: string
          post_url: string
          posted_at: string
          updated_at?: string
        }
        Update: {
          councilor_id?: string
          created_at?: string
          post_id?: string
          post_type?: string
          post_url?: string
          posted_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "councilor_x_posts_councilor_id_fkey"
            columns: ["councilor_id"]
            isOneToOne: false
            referencedRelation: "councilors"
            referencedColumns: ["id"]
          },
        ]
      }
      councilor_x_sync_states: {
        Row: {
          councilor_id: string
          created_at: string
          last_seen_post_id: string | null
          last_successful_sync_at: string | null
          updated_at: string
          x_user_id: string | null
          x_username: string
        }
        Insert: {
          councilor_id: string
          created_at?: string
          last_seen_post_id?: string | null
          last_successful_sync_at?: string | null
          updated_at?: string
          x_user_id?: string | null
          x_username: string
        }
        Update: {
          councilor_id?: string
          created_at?: string
          last_seen_post_id?: string | null
          last_successful_sync_at?: string | null
          updated_at?: string
          x_user_id?: string | null
          x_username?: string
        }
        Relationships: [
          {
            foreignKeyName: "councilor_x_sync_states_councilor_id_fkey"
            columns: ["councilor_id"]
            isOneToOne: true
            referencedRelation: "councilors"
            referencedColumns: ["id"]
          },
        ]
      }
      councilors: {
        Row: {
          created_at: string
          display_name: string
          icon_url: string | null
          id: string
          is_active: boolean
          normalized_name: string
          updated_at: string
          x_account_url: string | null
        }
        Insert: {
          created_at?: string
          display_name: string
          icon_url?: string | null
          id?: string
          is_active?: boolean
          normalized_name: string
          updated_at?: string
          x_account_url?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string
          icon_url?: string | null
          id?: string
          is_active?: boolean
          normalized_name?: string
          updated_at?: string
          x_account_url?: string | null
        }
        Relationships: []
      }
      diet_sessions: {
        Row: {
          created_at: string
          end_date: string
          id: string
          is_active: boolean
          name: string
          shugiin_url: string | null
          slug: string | null
          start_date: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          is_active?: boolean
          name: string
          shugiin_url?: string | null
          slug?: string | null
          start_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          is_active?: boolean
          name?: string
          shugiin_url?: string | null
          slug?: string | null
          start_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      expert_registrations: {
        Row: {
          affiliation: string
          created_at: string
          email: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          affiliation: string
          created_at?: string
          email: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          affiliation?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      interview_configs: {
        Row: {
          bill_id: string
          chat_model: string | null
          created_at: string
          deleted_at: string | null
          estimated_duration: number | null
          id: string
          mode: Database["public"]["Enums"]["interview_mode_enum"]
          name: string
          status: Database["public"]["Enums"]["interview_config_status_enum"]
          themes: string[] | null
          updated_at: string
        }
        Insert: {
          bill_id: string
          chat_model?: string | null
          created_at?: string
          deleted_at?: string | null
          estimated_duration?: number | null
          id?: string
          mode?: Database["public"]["Enums"]["interview_mode_enum"]
          name: string
          status?: Database["public"]["Enums"]["interview_config_status_enum"]
          themes?: string[] | null
          updated_at?: string
        }
        Update: {
          bill_id?: string
          chat_model?: string | null
          created_at?: string
          deleted_at?: string | null
          estimated_duration?: number | null
          id?: string
          mode?: Database["public"]["Enums"]["interview_mode_enum"]
          name?: string
          status?: Database["public"]["Enums"]["interview_config_status_enum"]
          themes?: string[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_configs_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          interview_session_id: string
          role: Database["public"]["Enums"]["interview_role_enum"]
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          interview_session_id: string
          role: Database["public"]["Enums"]["interview_role_enum"]
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          interview_session_id?: string
          role?: Database["public"]["Enums"]["interview_role_enum"]
        }
        Relationships: [
          {
            foreignKeyName: "interview_messages_interview_session_id_fkey"
            columns: ["interview_session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_opinion: {
        Row: {
          bill_sentiment: string | null
          content: string
          contextual_quote: string | null
          created_at: string
          id: string
          interview_report_id: string
          opinion_index: number
          richness: number | null
          source_message_id: string | null
          title: string
          topic_extracted_at: string | null
        }
        Insert: {
          bill_sentiment?: string | null
          content: string
          contextual_quote?: string | null
          created_at?: string
          id?: string
          interview_report_id: string
          opinion_index: number
          richness?: number | null
          source_message_id?: string | null
          title: string
          topic_extracted_at?: string | null
        }
        Update: {
          bill_sentiment?: string | null
          content?: string
          contextual_quote?: string | null
          created_at?: string
          id?: string
          interview_report_id?: string
          opinion_index?: number
          richness?: number | null
          source_message_id?: string | null
          title?: string
          topic_extracted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "interview_opinion_interview_report_id_fkey"
            columns: ["interview_report_id"]
            isOneToOne: false
            referencedRelation: "interview_report"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_questions: {
        Row: {
          created_at: string
          follow_up_guide: string | null
          id: string
          interview_config_id: string
          question: string
          question_order: number
          quick_replies: string[] | null
          target_audience: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          follow_up_guide?: string | null
          id?: string
          interview_config_id: string
          question: string
          question_order: number
          quick_replies?: string[] | null
          target_audience?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          follow_up_guide?: string | null
          id?: string
          interview_config_id?: string
          question?: string
          question_order?: number
          quick_replies?: string[] | null
          target_audience?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_questions_interview_config_id_fkey"
            columns: ["interview_config_id"]
            isOneToOne: false
            referencedRelation: "interview_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_rating_feedbacks: {
        Row: {
          created_at: string
          id: string
          interview_session_id: string
          tag: Database["public"]["Enums"]["interview_feedback_tag_enum"]
        }
        Insert: {
          created_at?: string
          id?: string
          interview_session_id: string
          tag: Database["public"]["Enums"]["interview_feedback_tag_enum"]
        }
        Update: {
          created_at?: string
          id?: string
          interview_session_id?: string
          tag?: Database["public"]["Enums"]["interview_feedback_tag_enum"]
        }
        Relationships: [
          {
            foreignKeyName: "interview_rating_feedbacks_interview_session_id_fkey"
            columns: ["interview_session_id"]
            isOneToOne: false
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_report: {
        Row: {
          content_richness: Json | null
          created_at: string
          id: string
          interview_session_id: string
          is_public_by_admin: boolean
          is_public_by_user: boolean
          moderation_reasoning: string | null
          moderation_score: number | null
          moderation_status:
            | Database["public"]["Enums"]["moderation_status_enum"]
            | null
          opinions: Json | null
          opinions_reextracted_at: string | null
          role: Database["public"]["Enums"]["interview_report_role_enum"] | null
          role_description: string | null
          role_title: string | null
          stance: Database["public"]["Enums"]["stance_type_enum"] | null
          summary: string | null
          total_content_richness: number | null
          updated_at: string
        }
        Insert: {
          content_richness?: Json | null
          created_at?: string
          id?: string
          interview_session_id: string
          is_public_by_admin?: boolean
          is_public_by_user?: boolean
          moderation_reasoning?: string | null
          moderation_score?: number | null
          moderation_status?:
            | Database["public"]["Enums"]["moderation_status_enum"]
            | null
          opinions?: Json | null
          opinions_reextracted_at?: string | null
          role?:
            | Database["public"]["Enums"]["interview_report_role_enum"]
            | null
          role_description?: string | null
          role_title?: string | null
          stance?: Database["public"]["Enums"]["stance_type_enum"] | null
          summary?: string | null
          total_content_richness?: number | null
          updated_at?: string
        }
        Update: {
          content_richness?: Json | null
          created_at?: string
          id?: string
          interview_session_id?: string
          is_public_by_admin?: boolean
          is_public_by_user?: boolean
          moderation_reasoning?: string | null
          moderation_score?: number | null
          moderation_status?:
            | Database["public"]["Enums"]["moderation_status_enum"]
            | null
          opinions?: Json | null
          opinions_reextracted_at?: string | null
          role?:
            | Database["public"]["Enums"]["interview_report_role_enum"]
            | null
          role_description?: string | null
          role_title?: string | null
          stance?: Database["public"]["Enums"]["stance_type_enum"] | null
          summary?: string | null
          total_content_richness?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_report_interview_session_id_fkey"
            columns: ["interview_session_id"]
            isOneToOne: true
            referencedRelation: "interview_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_report_recipients: {
        Row: {
          candidate_source: string
          contact_email: string | null
          contact_name: string | null
          councilor_id: string
          created_at: string
          id: string
          interview_report_id: string
          sent_at: string | null
          share_contact: boolean
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          candidate_source?: string
          contact_email?: string | null
          contact_name?: string | null
          councilor_id: string
          created_at?: string
          id?: string
          interview_report_id: string
          sent_at?: string | null
          share_contact?: boolean
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          candidate_source?: string
          contact_email?: string | null
          contact_name?: string | null
          councilor_id?: string
          created_at?: string
          id?: string
          interview_report_id?: string
          sent_at?: string | null
          share_contact?: boolean
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_report_recipients_councilor_id_fkey"
            columns: ["councilor_id"]
            isOneToOne: false
            referencedRelation: "councilors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_report_recipients_interview_report_id_fkey"
            columns: ["interview_report_id"]
            isOneToOne: false
            referencedRelation: "interview_report"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_sessions: {
        Row: {
          archived_at: string | null
          completed_at: string | null
          created_at: string
          id: string
          interview_config_id: string
          langfuse_session_id: string | null
          rating: number | null
          started_at: string
          updated_at: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          interview_config_id: string
          langfuse_session_id?: string | null
          rating?: number | null
          started_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          interview_config_id?: string
          langfuse_session_id?: string | null
          rating?: number | null
          started_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_sessions_interview_config_id_fkey"
            columns: ["interview_config_id"]
            isOneToOne: false
            referencedRelation: "interview_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      mirai_stances: {
        Row: {
          bill_id: string
          comment: string | null
          created_at: string
          id: string
          type: Database["public"]["Enums"]["stance_type_enum"]
          updated_at: string
        }
        Insert: {
          bill_id: string
          comment?: string | null
          created_at?: string
          id?: string
          type: Database["public"]["Enums"]["stance_type_enum"]
          updated_at?: string
        }
        Update: {
          bill_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          type?: Database["public"]["Enums"]["stance_type_enum"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mirai_stances_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: true
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      preview_tokens: {
        Row: {
          bill_id: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          token: string
        }
        Insert: {
          bill_id: string
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          token: string
        }
        Update: {
          bill_id?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "preview_tokens_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      issue_reports: {
        Row: {
          bill_id: string | null
          category: string
          contact_email: string | null
          contact_name: string | null
          created_at: string
          id: string
          message: string
          page_url: string | null
          status: string
          updated_at: string
          user_agent: string | null
        }
        Insert: {
          bill_id?: string | null
          category?: string
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          id?: string
          message: string
          page_url?: string | null
          status?: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          bill_id?: string | null
          category?: string
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          id?: string
          message?: string
          page_url?: string | null
          status?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "issue_reports_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_recommendations: {
        Row: {
          bill_ids: string[]
          created_at: string
          id: string
          preference_version: number
          profile_id: string
          recommendation_date: string
          sources: Database["public"]["Enums"]["recommendation_source_enum"][]
        }
        Insert: {
          bill_ids?: string[]
          created_at?: string
          id?: string
          preference_version: number
          profile_id: string
          recommendation_date: string
          sources?: Database["public"]["Enums"]["recommendation_source_enum"][]
        }
        Update: {
          bill_ids?: string[]
          created_at?: string
          id?: string
          preference_version?: number
          profile_id?: string
          recommendation_date?: string
          sources?: Database["public"]["Enums"]["recommendation_source_enum"][]
        }
        Relationships: [
          {
            foreignKeyName: "daily_recommendations_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "recommendation_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          enabled: boolean
          endpoint: string
          id: string
          last_attempted_at: string | null
          last_notification_date: string | null
          last_notification_status:
            | Database["public"]["Enums"]["push_notification_status_enum"]
            | null
          p256dh: string
          profile_id: string
          updated_at: string
        }
        Insert: {
          auth: string
          created_at?: string
          enabled?: boolean
          endpoint: string
          id?: string
          last_attempted_at?: string | null
          last_notification_date?: string | null
          last_notification_status?:
            | Database["public"]["Enums"]["push_notification_status_enum"]
            | null
          p256dh: string
          profile_id: string
          updated_at?: string
        }
        Update: {
          auth?: string
          created_at?: string
          enabled?: boolean
          endpoint?: string
          id?: string
          last_attempted_at?: string | null
          last_notification_date?: string | null
          last_notification_status?:
            | Database["public"]["Enums"]["push_notification_status_enum"]
            | null
          p256dh?: string
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "recommendation_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_api_rate_limits: {
        Row: {
          key_hash: string
          request_count: number
          route_key: string
          updated_at: string
          window_start: string
        }
        Insert: {
          key_hash: string
          request_count?: number
          route_key: string
          updated_at?: string
          window_start: string
        }
        Update: {
          key_hash?: string
          request_count?: number
          route_key?: string
          updated_at?: string
          window_start?: string
        }
        Relationships: []
      }
      recommendation_impressions: {
        Row: {
          bill_id: string
          display_source: Database["public"]["Enums"]["recommendation_display_source_enum"]
          first_displayed_at: string
          profile_id: string
        }
        Insert: {
          bill_id: string
          display_source: Database["public"]["Enums"]["recommendation_display_source_enum"]
          first_displayed_at?: string
          profile_id: string
        }
        Update: {
          bill_id?: string
          display_source?: Database["public"]["Enums"]["recommendation_display_source_enum"]
          first_displayed_at?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendation_impressions_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendation_impressions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "recommendation_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_profiles: {
        Row: {
          created_at: string
          id: string
          installation_id: string
          preference_version: number
          selected_parent_category_ids: string[]
          selected_small_tags: string[]
          timezone: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          installation_id: string
          preference_version?: number
          selected_parent_category_ids: string[]
          selected_small_tags: string[]
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          installation_id?: string
          preference_version?: number
          selected_parent_category_ids?: string[]
          selected_small_tags?: string[]
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      report_reactions: {
        Row: {
          created_at: string
          id: string
          interview_report_id: string
          reaction_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          interview_report_id: string
          reaction_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          interview_report_id?: string
          reaction_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_reactions_interview_report_id_fkey"
            columns: ["interview_report_id"]
            isOneToOne: false
            referencedRelation: "interview_report"
            referencedColumns: ["id"]
          },
        ]
      }
      tags: {
        Row: {
          created_at: string
          description: string | null
          featured_priority: number | null
          id: string
          label: string
          major_category: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          featured_priority?: number | null
          id?: string
          label: string
          major_category?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          featured_priority?: number | null
          id?: string
          label?: string
          major_category?: string
          updated_at?: string
        }
        Relationships: []
      }
      topic: {
        Row: {
          created_at: string
          description: string
          id: string
          sort_order: number
          title: string
          version_id: string
        }
        Insert: {
          created_at?: string
          description: string
          id?: string
          sort_order?: number
          title: string
          version_id: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          sort_order?: number
          title?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "topic_analysis_version"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_analysis_classifications: {
        Row: {
          id: string
          interview_report_id: string
          opinion_index: number
          topic_id: string
          version_id: string
        }
        Insert: {
          id?: string
          interview_report_id: string
          opinion_index: number
          topic_id: string
          version_id: string
        }
        Update: {
          id?: string
          interview_report_id?: string
          opinion_index?: number
          topic_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_analysis_classifications_interview_report_id_fkey"
            columns: ["interview_report_id"]
            isOneToOne: false
            referencedRelation: "interview_report"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_analysis_classifications_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topic_analysis_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_analysis_classifications_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "topic_analysis_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_analysis_topics: {
        Row: {
          created_at: string
          description_md: string
          id: string
          name: string
          representative_opinions: Json
          sort_order: number
          version_id: string
        }
        Insert: {
          created_at?: string
          description_md: string
          id?: string
          name: string
          representative_opinions?: Json
          sort_order?: number
          version_id: string
        }
        Update: {
          created_at?: string
          description_md?: string
          id?: string
          name?: string
          representative_opinions?: Json
          sort_order?: number
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_analysis_topics_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "topic_analysis_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_analysis_version: {
        Row: {
          bill_id: string
          completed_at: string | null
          created_at: string
          current_step: string | null
          error_message: string | null
          id: string
          is_published: boolean
          model: string | null
          progress: Json | null
          prompt_version: string | null
          source_opinion_count: number | null
          started_at: string | null
          status: Database["public"]["Enums"]["topic_analysis_status"]
          trigger: string
          version: number
        }
        Insert: {
          bill_id: string
          completed_at?: string | null
          created_at?: string
          current_step?: string | null
          error_message?: string | null
          id?: string
          is_published?: boolean
          model?: string | null
          progress?: Json | null
          prompt_version?: string | null
          source_opinion_count?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["topic_analysis_status"]
          trigger: string
          version: number
        }
        Update: {
          bill_id?: string
          completed_at?: string | null
          created_at?: string
          current_step?: string | null
          error_message?: string | null
          id?: string
          is_published?: boolean
          model?: string | null
          progress?: Json | null
          prompt_version?: string | null
          source_opinion_count?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["topic_analysis_status"]
          trigger?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "topic_analysis_version_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_analysis_versions: {
        Row: {
          bill_id: string
          completed_at: string | null
          created_at: string
          current_step: string | null
          error_message: string | null
          id: string
          intermediate_results: Json | null
          phase_data: Json | null
          started_at: string | null
          status: string
          summary_md: string | null
          updated_at: string
          version: number
        }
        Insert: {
          bill_id: string
          completed_at?: string | null
          created_at?: string
          current_step?: string | null
          error_message?: string | null
          id?: string
          intermediate_results?: Json | null
          phase_data?: Json | null
          started_at?: string | null
          status?: string
          summary_md?: string | null
          updated_at?: string
          version: number
        }
        Update: {
          bill_id?: string
          completed_at?: string | null
          created_at?: string
          current_step?: string | null
          error_message?: string | null
          id?: string
          intermediate_results?: Json | null
          phase_data?: Json | null
          started_at?: string | null
          status?: string
          summary_md?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "topic_analysis_versions_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_opinion: {
        Row: {
          opinion_id: string
          topic_id: string
          version_id: string
        }
        Insert: {
          opinion_id: string
          topic_id: string
          version_id: string
        }
        Update: {
          opinion_id?: string
          topic_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_opinion_opinion_id_fkey"
            columns: ["opinion_id"]
            isOneToOne: false
            referencedRelation: "interview_opinion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_opinion_topic_fk"
            columns: ["version_id", "topic_id"]
            isOneToOne: false
            referencedRelation: "topic"
            referencedColumns: ["version_id", "id"]
          },
          {
            foreignKeyName: "topic_opinion_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "topic_analysis_version"
            referencedColumns: ["id"]
          },
        ]
      }
      public_comment_ad_daily_stats: {
        Row: {
          ad_theme: string
          created_at: string
          id: string
          impressions: number
          link_clicks: number
          spend_yen: number
          stat_date: string
          updated_at: string
          utm_campaign: string
          utm_content: string
          utm_source: string
        }
        Insert: {
          ad_theme: string
          created_at?: string
          id?: string
          impressions?: number
          link_clicks?: number
          spend_yen?: number
          stat_date: string
          updated_at?: string
          utm_campaign: string
          utm_content: string
          utm_source?: string
        }
        Update: {
          ad_theme?: string
          created_at?: string
          id?: string
          impressions?: number
          link_clicks?: number
          spend_yen?: number
          stat_date?: string
          updated_at?: string
          utm_campaign?: string
          utm_content?: string
          utm_source?: string
        }
        Relationships: []
      }
      public_comment_auth_handoffs: {
        Row: {
          anonymous_user_id: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          session_id: string
          token_hash: string
        }
        Insert: {
          anonymous_user_id: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          session_id: string
          token_hash: string
        }
        Update: {
          anonymous_user_id?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          session_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_comment_auth_handoffs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "public_comment_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      public_comment_campaigns: {
        Row: {
          created_at: string
          id: string
          interview_mode: Database["public"]["Enums"]["interview_mode_enum"]
          official_url: string
          slug: string
          status: string
          submission_deadline: string
          submission_url: string
          target_audiences: Json
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          interview_mode?: Database["public"]["Enums"]["interview_mode_enum"]
          official_url: string
          slug: string
          status?: string
          submission_deadline: string
          submission_url: string
          target_audiences?: Json
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          interview_mode?: Database["public"]["Enums"]["interview_mode_enum"]
          official_url?: string
          slug?: string
          status?: string
          submission_deadline?: string
          submission_url?: string
          target_audiences?: Json
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      public_comment_drafts: {
        Row: {
          ai_body: string
          created_at: string
          fact_check_notes: string[]
          final_body: string
          id: string
          publication_requested_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          session_id: string
          source_refs: Json
          target_ordinances: string[]
          updated_at: string
        }
        Insert: {
          ai_body: string
          created_at?: string
          fact_check_notes?: string[]
          final_body: string
          id?: string
          publication_requested_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          session_id: string
          source_refs?: Json
          target_ordinances?: string[]
          updated_at?: string
        }
        Update: {
          ai_body?: string
          created_at?: string
          fact_check_notes?: string[]
          final_body?: string
          id?: string
          publication_requested_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          session_id?: string
          source_refs?: Json
          target_ordinances?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_comment_drafts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "public_comment_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      public_comment_email_preferences: {
        Row: {
          consent_version: string;
          consented_at: string | null;
          opted_in: boolean;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          consent_version: string;
          consented_at?: string | null;
          opted_in?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          consent_version?: string;
          consented_at?: string | null;
          opted_in?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      public_comment_interview_turns: {
        Row: {
          request_id: string
          response: Json
          session_id: string
        }
        Insert: {
          request_id: string
          response: Json
          session_id: string
        }
        Update: {
          request_id?: string
          response?: Json
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_comment_interview_turns_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "public_comment_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      public_comment_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          question_id: string | null
          role: string
          session_id: string
          stage: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          question_id?: string | null
          role: string
          session_id: string
          stage: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          question_id?: string | null
          role?: string
          session_id?: string
          stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_comment_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "public_comment_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      public_comment_sessions: {
        Row: {
          ad_theme: string | null
          arrived_at: string | null
          campaign_id: string
          completed_at: string | null
          consent_version: string | null
          consented_at: string
          created_at: string
          draft_generation_error_code: string | null
          draft_generation_finished_at: string | null
          draft_generation_started_at: string | null
          draft_generation_status: string
          draft_generation_token: string | null
          event_invitation_consent_version: string | null
          event_invitation_opt_in: boolean
          funnel_completion_mode: string | null
          id: string
          interview_revision: number
          interview_state: Json | null
          publication_status: string
          receipt_opt_in: boolean
          started_at: string
          superseded_at: string | null
          updated_at: string
          user_id: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        Insert: {
          ad_theme?: string | null
          arrived_at?: string | null
          campaign_id: string
          completed_at?: string | null
          consent_version?: string | null
          consented_at: string
          created_at?: string
          draft_generation_error_code?: string | null
          draft_generation_finished_at?: string | null
          draft_generation_started_at?: string | null
          draft_generation_status?: string
          draft_generation_token?: string | null
          event_invitation_consent_version?: string | null
          event_invitation_opt_in?: boolean
          funnel_completion_mode?: string | null
          id?: string
          interview_revision?: number
          interview_state?: Json | null
          publication_status?: string
          receipt_opt_in?: boolean
          started_at?: string
          superseded_at?: string | null
          updated_at?: string
          user_id: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          ad_theme?: string | null
          arrived_at?: string | null
          campaign_id?: string
          completed_at?: string | null
          consent_version?: string | null
          consented_at?: string
          created_at?: string
          draft_generation_error_code?: string | null
          draft_generation_finished_at?: string | null
          draft_generation_started_at?: string | null
          draft_generation_status?: string
          draft_generation_token?: string | null
          event_invitation_consent_version?: string | null
          event_invitation_opt_in?: boolean
          funnel_completion_mode?: string | null
          id?: string
          interview_revision?: number
          interview_state?: Json | null
          publication_status?: string
          receipt_opt_in?: boolean
          started_at?: string
          superseded_at?: string | null
          updated_at?: string
          user_id?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "public_comment_sessions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "public_comment_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      public_comment_receipts: {
        Row: {
          accepted_at: string | null
          attempt_count: number
          body: string
          consent_version: string
          conversation: Json
          created_at: string
          failure_code: string | null
          final_body: string
          first_attempt_at: string | null
          id: string
          idempotency_key: string
          lease_expires_at: string | null
          lease_token: string | null
          next_attempt_at: string | null
          provider_id: string | null
          recipient: string | null
          sender: string | null
          session_id: string
          status: string
          subject: string
        }
        Insert: {
          accepted_at?: string | null
          attempt_count?: number
          body: string
          consent_version: string
          conversation: Json
          created_at?: string
          failure_code?: string | null
          final_body: string
          first_attempt_at?: string | null
          id?: string
          idempotency_key: string
          lease_expires_at?: string | null
          lease_token?: string | null
          next_attempt_at?: string | null
          provider_id?: string | null
          recipient?: string | null
          sender?: string | null
          session_id: string
          status?: string
          subject: string
        }
        Update: {
          accepted_at?: string | null
          attempt_count?: number
          body?: string
          consent_version?: string
          conversation?: Json
          created_at?: string
          failure_code?: string | null
          final_body?: string
          first_attempt_at?: string | null
          id?: string
          idempotency_key?: string
          lease_expires_at?: string | null
          lease_token?: string | null
          next_attempt_at?: string | null
          provider_id?: string | null
          recipient?: string | null
          sender?: string | null
          session_id?: string
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_comment_receipts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "public_comment_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      public_comment_event_invitations: {
        Row: {
          accepted_at: string | null
          attempt_count: number
          body: string
          click_token: string
          consent_version: string
          created_at: string
          delivered_at: string | null
          delivery_status: string | null
          failure_code: string | null
          first_attempt_at: string | null
          html: string
          id: string
          idempotency_key: string
          lease_expires_at: string | null
          lease_token: string | null
          next_attempt_at: string | null
          provider_id: string | null
          recipient: string | null
          sender: string | null
          session_id: string
          status: string
          subject: string
        }
        Insert: {
          accepted_at?: string | null
          attempt_count?: number
          body: string
          click_token?: string
          consent_version: string
          created_at?: string
          delivered_at?: string | null
          delivery_status?: string | null
          failure_code?: string | null
          first_attempt_at?: string | null
          html: string
          id?: string
          idempotency_key: string
          lease_expires_at?: string | null
          lease_token?: string | null
          next_attempt_at?: string | null
          provider_id?: string | null
          recipient?: string | null
          sender?: string | null
          session_id: string
          status?: string
          subject: string
        }
        Update: {
          accepted_at?: string | null
          attempt_count?: number
          body?: string
          click_token?: string
          consent_version?: string
          created_at?: string
          delivered_at?: string | null
          delivery_status?: string | null
          failure_code?: string | null
          first_attempt_at?: string | null
          html?: string
          id?: string
          idempotency_key?: string
          lease_expires_at?: string | null
          lease_token?: string | null
          next_attempt_at?: string | null
          provider_id?: string | null
          recipient?: string | null
          sender?: string | null
          session_id?: string
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_comment_event_invitations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "public_comment_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      public_comment_event_registrations: {
        Row: {
          ad_theme: string | null
          agreement_version: string
          attendance_recorded_by: string | null
          attended_at: string | null
          attendee_name: string
          created_at: string
          email: string
          email_normalized: string
          event_slug: string
          funnel_visit_id: string | null
          id: string
          interests: string[]
          last_submitted_at: string
          note: string | null
          registered_at: string
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_source: string | null
        }
        Insert: {
          ad_theme?: string | null
          agreement_version: string
          attendance_recorded_by?: string | null
          attended_at?: string | null
          attendee_name: string
          created_at?: string
          email: string
          email_normalized: string
          event_slug: string
          funnel_visit_id?: string | null
          id?: string
          interests?: string[]
          last_submitted_at?: string
          note?: string | null
          registered_at?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_source?: string | null
        }
        Update: {
          ad_theme?: string | null
          agreement_version?: string
          attendance_recorded_by?: string | null
          attended_at?: string | null
          attendee_name?: string
          created_at?: string
          email?: string
          email_normalized?: string
          event_slug?: string
          funnel_visit_id?: string | null
          id?: string
          interests?: string[]
          last_submitted_at?: string
          note?: string | null
          registered_at?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "public_comment_event_registrations_funnel_visit_id_fkey"
            columns: ["funnel_visit_id"]
            isOneToOne: false
            referencedRelation: "public_comment_funnel_visits"
            referencedColumns: ["id"]
          },
        ]
      }
      public_comment_funnel_visits: {
        Row: {
          ad_theme: string
          arrived_at: string | null
          campaign_id: string | null
          checkpoint_choice: string | null
          completion_mode: string | null
          core_completed_at: string | null
          created_at: string
          event_attended_at: string | null
          event_invitation_accepted_at: string | null
          event_invitation_clicked_at: string | null
          event_invitation_delivered_at: string | null
          event_invitation_delivery_status: string | null
          event_registered_at: string | null
          event_signup_link_clicked_at: string | null
          google_claimed_at: string | null
          id: string
          interview_completed_at: string | null
          interview_started_at: string | null
          journey_type: string
          landing_path: string
          public_token: string
          session_id: string | null
          short_link_opened_at: string | null
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        Insert: {
          ad_theme: string
          arrived_at?: string | null
          campaign_id?: string | null
          checkpoint_choice?: string | null
          completion_mode?: string | null
          core_completed_at?: string | null
          created_at?: string
          event_attended_at?: string | null
          event_invitation_accepted_at?: string | null
          event_invitation_clicked_at?: string | null
          event_invitation_delivered_at?: string | null
          event_invitation_delivery_status?: string | null
          event_registered_at?: string | null
          event_signup_link_clicked_at?: string | null
          google_claimed_at?: string | null
          id?: string
          interview_completed_at?: string | null
          interview_started_at?: string | null
          journey_type: string
          landing_path: string
          public_token?: string
          session_id?: string | null
          short_link_opened_at?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          ad_theme?: string
          arrived_at?: string | null
          campaign_id?: string | null
          checkpoint_choice?: string | null
          completion_mode?: string | null
          core_completed_at?: string | null
          created_at?: string
          event_attended_at?: string | null
          event_invitation_accepted_at?: string | null
          event_invitation_clicked_at?: string | null
          event_invitation_delivered_at?: string | null
          event_invitation_delivery_status?: string | null
          event_registered_at?: string | null
          event_signup_link_clicked_at?: string | null
          google_claimed_at?: string | null
          id?: string
          interview_completed_at?: string | null
          interview_started_at?: string | null
          journey_type?: string
          landing_path?: string
          public_token?: string
          session_id?: string | null
          short_link_opened_at?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "public_comment_funnel_visits_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "public_comment_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_comment_funnel_visits_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "public_comment_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      stance_dialogue_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          phase: string
          quick_replies: string[]
          request_id: string
          role: string
          session_id: string
          source_ids: string[]
          turn_index: number
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          phase: string
          quick_replies?: string[]
          request_id: string
          role: string
          session_id: string
          source_ids?: string[]
          turn_index: number
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          phase?: string
          quick_replies?: string[]
          request_id?: string
          role?: string
          session_id?: string
          source_ids?: string[]
          turn_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "stance_dialogue_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "stance_dialogue_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      stance_dialogue_outcomes: {
        Row: {
          ai_card: Json
          bridge_choice: string
          created_at: string
          final_card: Json | null
          generation_count: number
          note: string
          seed_ids: string[]
          session_id: string
          stance_after: string | null
          updated_at: string
        }
        Insert: {
          ai_card: Json
          bridge_choice: string
          created_at?: string
          final_card?: Json | null
          generation_count?: number
          note?: string
          seed_ids?: string[]
          session_id: string
          stance_after?: string | null
          updated_at?: string
        }
        Update: {
          ai_card?: Json
          bridge_choice?: string
          created_at?: string
          final_card?: Json | null
          generation_count?: number
          note?: string
          seed_ids?: string[]
          session_id?: string
          stance_after?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stance_dialogue_outcomes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "stance_dialogue_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      stance_dialogue_sessions: {
        Row: {
          abandoned_at: string | null
          completed_at: string | null
          consent_version: string
          consented_at: string
          created_at: string
          id: string
          initial_stance: string
          reason_ids: string[]
          topic_slug: string
          updated_at: string
          user_id: string
        }
        Insert: {
          abandoned_at?: string | null
          completed_at?: string | null
          consent_version: string
          consented_at: string
          created_at?: string
          id?: string
          initial_stance: string
          reason_ids?: string[]
          topic_slug: string
          updated_at?: string
          user_id: string
        }
        Update: {
          abandoned_at?: string | null
          completed_at?: string | null
          consent_version?: string
          consented_at?: string
          created_at?: string
          id?: string
          initial_stance?: string
          reason_ids?: string[]
          topic_slug?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_budget_dataset: {
        Args: { p_dataset_id: string }
        Returns: Json
      }
      archive_reviewed_budget_topic: {
        Args: { p_payload: Json }
        Returns: Json
      }
      apply_admin_role_if_eligible: {
        Args: { target_user_id: string }
        Returns: boolean
      }
      bulk_publish_reports: {
        Args: {
          p_config_id: string
          p_max_moderation_score: number
          p_min_content_richness: number
        }
        Returns: number
      }
      count_bulk_publish_targets: {
        Args: {
          p_config_id: string
          p_max_moderation_score: number
          p_min_content_richness: number
        }
        Returns: number
      }
      count_public_reports_by_stance: {
        Args: { p_bill_id: string }
        Returns: {
          count: number
          stance: string
        }[]
      }
      get_budget_official_hierarchy: {
        Args: {
          p_account_code?: string | null
          p_fiscal_year?: number | null
        }
        Returns: Json
      }
      get_budget_overview: {
        Args: { p_fiscal_year?: number | null }
        Returns: Json
      }
      get_budget_program_detail: {
        Args: {
          p_budget_program_identity_id: string
          p_fiscal_year?: number | null
        }
        Returns: Json
      }
      get_budget_revenue_item: {
        Args: {
          p_fiscal_year?: number | null
          p_revenue_item_key: string
        }
        Returns: Json
      }
      count_reactions_by_report_ids: {
        Args: { report_ids: string[] }
        Returns: {
          cnt: number
          interview_report_id: string
          reaction_type: string
        }[]
      }
      count_sessions_by_config_ids: {
        Args: { p_config_ids: string[] }
        Returns: {
          interview_config_id: string
          session_count: number
        }[]
      }
      import_budget_dataset: {
        Args: { p_payload: Json }
        Returns: Json
      }
      claim_council_search_index_jobs: {
        Args: { p_limit?: number }
        Returns: {
          attempt_count: number
          bill_id: string
          requested_at: string
        }[]
      }
      claim_bill_seo_generation: {
        Args: {
          p_bill_id: string
          p_force?: boolean
          p_source_hash: string
        }
        Returns: boolean
      }
      claim_daily_push_subscriptions: {
        Args: { p_limit?: number; p_recommendation_date: string }
        Returns: {
          auth: string
          endpoint: string
          p256dh: string
          profile_id: string
          subscription_id: string
        }[]
      }
      consume_recommendation_rate_limit: {
        Args: {
          p_key_hash: string
          p_limit: number
          p_route_key: string
          p_window_start: string
        }
        Returns: boolean
      }
      enqueue_council_search_index_job: {
        Args: { p_bill_id: string }
        Returns: undefined
      }
      persist_councilor_x_post_sync: {
        Args: {
          p_active_accounts: Json
          p_posts: Json
          p_sync_states: Json
          p_synced_at: string
        }
        Returns: {
          deleted_count: number
          stored_count: number
        }[]
      }
      publish_reviewed_budget_topic: {
        Args: { p_payload: Json }
        Returns: Json
      }
      find_public_reports_by_bill_id_ordered_by_reactions: {
        Args: {
          p_bill_id: string
          p_limit?: number
          p_offset?: number
          p_sort_order?: string
          p_stance?: string
        }
        Returns: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["interview_report_role_enum"]
          role_title: string
          stance: Database["public"]["Enums"]["stance_type_enum"]
          summary: string
          total_content_richness: number
        }[]
      }
      find_sessions_ordered_by_helpful_count: {
        Args: {
          p_ascending?: boolean
          p_config_id: string
          p_limit?: number
          p_offset?: number
          p_role?: string
          p_stance?: string
          p_status?: string
          p_visibility?: string
        }
        Returns: {
          session_id: string
        }[]
      }
      find_sessions_ordered_by_message_count: {
        Args: {
          p_ascending?: boolean
          p_config_id: string
          p_limit?: number
          p_offset?: number
          p_role?: string
          p_stance?: string
          p_status?: string
          p_visibility?: string
        }
        Returns: {
          session_id: string
        }[]
      }
      find_sessions_ordered_by_moderation_score: {
        Args: {
          p_ascending?: boolean
          p_config_id: string
          p_limit?: number
          p_offset?: number
          p_role?: string
          p_stance?: string
          p_status?: string
          p_visibility?: string
        }
        Returns: {
          session_id: string
        }[]
      }
      find_sessions_ordered_by_total_content_richness: {
        Args: {
          p_ascending?: boolean
          p_config_id: string
          p_limit?: number
          p_offset?: number
          p_role?: string
          p_stance?: string
          p_status?: string
          p_visibility?: string
        }
        Returns: {
          session_id: string
        }[]
      }
      get_admin_users: {
        Args: never
        Returns: {
          created_at: string
          email: string
          id: string
          last_sign_in_at: string
        }[]
      }
      get_interview_message_counts: {
        Args: { session_ids: string[] }
        Returns: {
          interview_session_id: string
          message_count: number
        }[]
      }
      get_interview_statistics: {
        Args: { p_config_id: string }
        Returns: {
          avg_cost_usd: number
          avg_message_count: number
          avg_rating: number
          avg_total_content_richness: number
          completed_sessions: number
          feedback_irrelevant_questions: number
          feedback_misunderstood: number
          feedback_not_aligned: number
          feedback_other: number
          feedback_too_many_questions: number
          median_duration_seconds: number
          public_by_user_count: number
          role_daily_life_affected_count: number
          role_general_citizen_count: number
          role_subject_expert_count: number
          role_work_related_count: number
          stance_against_count: number
          stance_for_count: number
          stance_neutral_count: number
          total_cost_usd: number
          total_duration_seconds: number
          total_sessions: number
        }[]
      }
      is_admin: { Args: never; Returns: boolean }
      mark_opinions_extracted: {
        Args: { p_extracted_at: string; p_ids: string[] }
        Returns: undefined
      }
      normalize_budget_search_text: {
        Args: { p_value: string | null }
        Returns: string
      }
      publish_topic_analysis_version: {
        Args: { p_version_id: string }
        Returns: undefined
      }
      reset_recommendation_history: {
        Args: { p_installation_id: string }
        Returns: Database["public"]["Tables"]["recommendation_profiles"]["Row"]
      }
      save_recommendation_preferences: {
        Args: {
          p_installation_id: string
          p_selected_parent_category_ids: string[]
          p_selected_small_tags: string[]
          p_timezone: string
        }
        Returns: Database["public"]["Tables"]["recommendation_profiles"]["Row"]
      }
      search_council_bills: {
        Args: {
          p_committee_name: string | null
          p_content_type:
            | Database["public"]["Enums"]["bill_item_type"]
            | null
          p_councilor_ids: string[]
          p_councilor_names: string[]
          p_diet_session_ids: string[]
          p_limit: number
          p_major_category: string | null
          p_query_embedding: string | null
          p_query_terms: string[]
          p_similarity_threshold: number
        }
        Returns: {
          bill_id: string
          keyword_score: number
          score: number
          semantic_similarity: number
        }[]
      }
      search_budget_programs: {
        Args: {
          p_account_code?: string | null
          p_fiscal_year?: number | null
          p_include_zero_amount?: boolean
          p_page?: number
          p_page_size?: number
          p_query: string
        }
        Returns: {
          account_code: string
          account_name: string
          amount_thousand_yen: number
          budget_item_key: string
          budget_program_identity_id: string
          dataset_id: string
          department_display_name: string
          display_program_name: string
          fiscal_year: number
          has_public_identity_resolution: boolean
          is_zero_amount: boolean
          kan_code: string
          kan_name: string
          kou_code: string
          kou_name: string
          matched_field: string
          member_group_count: number
          member_program_count: number
          moku_code: string
          moku_name: string
          published_topics: Json
          related_revenue_count: number
          score: number
          total_count: number
        }[]
      }
      save_push_subscription: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_p256dh: string
          p_profile_id: string
        }
        Returns: Database["public"]["Tables"]["push_subscriptions"]["Row"]
      }
      set_active_diet_session: {
        Args: { target_session_id: string }
        Returns: undefined
      }
      sum_chat_usage_cost: {
        Args: { from_iso: string; to_iso: string }
        Returns: number
      }
      unpublish_reports_by_config_id: {
        Args: { p_config_id: string }
        Returns: undefined
      }
      validate_budget_dataset: {
        Args: { p_dataset_id: string }
        Returns: Json
      }
      save_public_comment_draft: {
        Args: {
          p_ai_body?: string
          p_fact_check_notes?: string[]
          p_final_body: string
          p_session_id: string
          p_source_refs?: Json
          p_target_ordinances: string[]
          p_user_id: string
        }
        Returns: {
          ai_body: string
          created_at: string
          fact_check_notes: string[]
          final_body: string
          id: string
          publication_requested_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          session_id: string
          source_refs: Json
          target_ordinances: string[]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "public_comment_drafts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_public_comment_draft_generation: {
        Args: { p_session_id: string; p_user_id: string }
        Returns: Json
      }
      consume_public_comment_auth_handoff: {
        Args: { p_target_user_id: string; p_token_hash: string }
        Returns: string
      }
      fail_public_comment_draft_generation: {
        Args: {
          p_error_code: string
          p_generation_token: string
          p_session_id: string
        }
        Returns: undefined
      }
      save_public_comment_generated_draft: {
        Args: {
          p_ai_body: string
          p_fact_check_notes: string[]
          p_final_body: string
          p_generation_token: string
          p_session_id: string
          p_source_refs: Json
          p_target_ordinances: string[]
        }
        Returns: {
          ai_body: string
          created_at: string
          fact_check_notes: string[]
          final_body: string
          id: string
          publication_requested_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          session_id: string
          source_refs: Json
          target_ordinances: string[]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "public_comment_drafts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finish_public_comment_receipt: {
        Args: {
          p_lease_token: string
          p_needs_review?: boolean
          p_provider_id?: string
          p_receipt_id: string
        }
        Returns: undefined
      }
      claim_public_comment_receipt: {
        Args: {
          p_config_failure?: string
          p_sender: string
          p_session_id: string
          p_user_id: string
        }
        Returns: {
          accepted_at: string | null
          attempt_count: number
          body: string
          consent_version: string
          conversation: Json
          created_at: string
          failure_code: string | null
          final_body: string
          first_attempt_at: string | null
          id: string
          idempotency_key: string
          lease_expires_at: string | null
          lease_token: string | null
          next_attempt_at: string | null
          provider_id: string | null
          recipient: string | null
          sender: string | null
          session_id: string
          status: string
          subject: string
        }[]
        SetofOptions: {
          from: "*"
          to: "public_comment_receipts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      commit_public_comment_interview_turn: {
        Args: {
          p_assistant_content?: string
          p_assistant_question_id?: string
          p_campaign_id: string
          p_expected_revision: number
          p_request_id: string
          p_session_id: string
          p_state: Json
          p_user_content?: string
          p_user_id: string
          p_user_question_id?: string
        }
        Returns: Json
      }
      complete_public_comment_session: {
        Args: {
          p_consent_version: string
          p_publication_requested: boolean
          p_receipt_opt_in: boolean
          p_session_id: string
          p_user_id: string
        }
        Returns: string
      }
      complete_public_comment_session_with_event_invitation: {
        Args: {
          p_consent_version: string
          p_event_body?: string
          p_event_click_token?: string
          p_event_html?: string
          p_event_invitation_consent_version?: string
          p_event_invitation_opt_in: boolean
          p_event_subject?: string
          p_publication_requested: boolean
          p_receipt_opt_in: boolean
          p_session_id: string
          p_user_id: string
        }
        Returns: string
      }
      claim_public_comment_event_invitation: {
        Args: {
          p_config_failure?: string
          p_sender: string
          p_session_id: string
          p_user_id: string
        }
        Returns: Database["public"]["Tables"]["public_comment_event_invitations"]["Row"][]
      }
      finish_public_comment_event_invitation: {
        Args: {
          p_invitation_id: string
          p_lease_token: string
          p_needs_review?: boolean
          p_provider_id?: string
        }
        Returns: undefined
      }
      register_public_comment_event: {
        Args: {
          p_agreement_version: string
          p_attendee_name: string
          p_email: string
          p_event_slug: string
          p_interests: string[]
          p_note?: string
          p_public_token: string
        }
        Returns: string
      }
      set_public_comment_event_attendance: {
        Args: {
          p_attended: boolean
          p_recorded_by?: string
          p_registration_id: string
        }
        Returns: undefined
      }
      start_public_comment_funnel_session: {
        Args: {
          p_campaign_id: string
          p_public_token?: string
          p_session_id: string
        }
        Returns: string
      }
    }
    Enums: {
      bill_item_type: "bill" | "report" | "petition" | "question"
      bill_publication_category: "report" | "general_question" | "budget"
      bill_publish_status:
        | "draft"
        | "published"
        | "coming_soon"
      bill_status_enum:
        | "introduced"
        | "in_originating_house"
        | "in_receiving_house"
        | "enacted"
        | "rejected"
        | "preparing"
      chat_role_enum: "user" | "system" | "assistant"
      council_search_chunk_kind:
        | "overview"
        | "content"
        | "councilor_statement"
      difficulty_level_enum: "normal" | "hard"
      house_enum: "HR" | "HC"
      interview_config_status_enum: "public" | "closed"
      interview_feedback_tag_enum:
        | "irrelevant_questions"
        | "not_aligned"
        | "misunderstood"
        | "too_many_questions"
        | "other"
      interview_mode_enum: "loop" | "bulk" | "targeted"
      interview_report_role_enum:
        | "subject_expert"
        | "work_related"
        | "daily_life_affected"
        | "general_citizen"
      interview_role_enum: "assistant" | "user"
      moderation_status_enum: "ok" | "warning" | "ng"
      push_notification_status_enum:
        | "processing"
        | "sent"
        | "skipped"
        | "failed"
        | "expired"
      recommendation_display_source_enum: "homepage" | "push"
      recommendation_source_enum:
        | "selected-subcategory"
        | "parent-category"
      stance_type_enum:
        | "for"
        | "against"
        | "neutral"
        | "conditional_for"
        | "conditional_against"
        | "considering"
        | "continued_deliberation"
        | "free_vote"
      topic_analysis_status: "pending" | "running" | "completed" | "failed"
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
    Enums: {
      bill_publication_category: [
        "report",
        "general_question",
        "budget",
      ],
      bill_publish_status: [
        "draft",
        "published",
        "coming_soon",
      ],
      bill_status_enum: [
        "introduced",
        "in_originating_house",
        "in_receiving_house",
        "enacted",
        "rejected",
        "preparing",
      ],
      chat_role_enum: ["user", "system", "assistant"],
      council_search_chunk_kind: [
        "overview",
        "content",
        "councilor_statement",
      ],
      difficulty_level_enum: ["normal", "hard"],
      house_enum: ["HR", "HC"],
      interview_config_status_enum: ["public", "closed"],
      interview_feedback_tag_enum: [
        "irrelevant_questions",
        "not_aligned",
        "misunderstood",
        "too_many_questions",
        "other",
      ],
      interview_mode_enum: ["loop", "bulk", "targeted"],
      interview_report_role_enum: [
        "subject_expert",
        "work_related",
        "daily_life_affected",
        "general_citizen",
      ],
      interview_role_enum: ["assistant", "user"],
      moderation_status_enum: ["ok", "warning", "ng"],
      push_notification_status_enum: [
        "processing",
        "sent",
        "skipped",
        "failed",
        "expired",
      ],
      recommendation_display_source_enum: ["homepage", "push"],
      recommendation_source_enum: [
        "selected-subcategory",
        "parent-category",
      ],
      stance_type_enum: [
        "for",
        "against",
        "neutral",
        "conditional_for",
        "conditional_against",
        "considering",
        "continued_deliberation",
        "free_vote",
      ],
      topic_analysis_status: ["pending", "running", "completed", "failed"],
    },
  },
} as const
