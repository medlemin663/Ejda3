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
      admin_audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          target_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          created_at: string
          customer_id: string
          ends_at: string
          id: string
          notes: string
          price_mru: number
          service_id: string
          starts_at: string
          status: Database["public"]["Enums"]["operation_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          ends_at: string
          id?: string
          notes?: string
          price_mru: number
          service_id: string
          starts_at: string
          status?: Database["public"]["Enums"]["operation_status"]
        }
        Update: {
          created_at?: string
          customer_id?: string
          ends_at?: string
          id?: string
          notes?: string
          price_mru?: number
          service_id?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["operation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "appointments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      brokerage_agreements: {
        Row: {
          base_price_mru: number
          broker_approved_at: string | null
          broker_earning_mru: number
          broker_id: string
          created_at: string
          customer_price_mru: number
          id: string
          listing_id: string
          owner_approved_at: string | null
          owner_id: string
          owner_net_mru: number
          pricing_model: Database["public"]["Enums"]["brokerage_pricing_model"]
          pricing_value: number
          proposed_by: string
          status: Database["public"]["Enums"]["brokerage_agreement_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_price_mru: number
          broker_approved_at?: string | null
          broker_earning_mru: number
          broker_id: string
          created_at?: string
          customer_price_mru: number
          id?: string
          listing_id: string
          owner_approved_at?: string | null
          owner_id: string
          owner_net_mru: number
          pricing_model: Database["public"]["Enums"]["brokerage_pricing_model"]
          pricing_value: number
          proposed_by: string
          status?: Database["public"]["Enums"]["brokerage_agreement_status"]
          updated_at?: string
        }
        Update: {
          base_price_mru?: number
          broker_approved_at?: string | null
          broker_earning_mru?: number
          broker_id?: string
          created_at?: string
          customer_price_mru?: number
          id?: string
          listing_id?: string
          owner_approved_at?: string | null
          owner_id?: string
          owner_net_mru?: number
          pricing_model?: Database["public"]["Enums"]["brokerage_pricing_model"]
          pricing_value?: number
          proposed_by?: string
          status?: Database["public"]["Enums"]["brokerage_agreement_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brokerage_agreements_broker_id_fkey"
            columns: ["broker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_agreements_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "brokerage_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_agreements_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_agreements_proposed_by_fkey"
            columns: ["proposed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      brokerage_events: {
        Row: {
          actor_id: string
          agreement_id: string | null
          created_at: string
          event_type: string
          id: string
          listing_id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          agreement_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          listing_id: string
          note?: string
        }
        Update: {
          actor_id?: string
          agreement_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          listing_id?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "brokerage_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_events_agreement_id_fkey"
            columns: ["agreement_id"]
            isOneToOne: false
            referencedRelation: "brokerage_agreements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_events_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "brokerage_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      brokerage_listings: {
        Row: {
          base_price_mru: number
          business_id: string | null
          category: string
          city: string
          created_at: string
          description: string
          id: string
          owner_id: string
          status: Database["public"]["Enums"]["brokerage_listing_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_price_mru: number
          business_id?: string | null
          category: string
          city: string
          created_at?: string
          description?: string
          id?: string
          owner_id: string
          status?: Database["public"]["Enums"]["brokerage_listing_status"]
          title: string
          updated_at?: string
        }
        Update: {
          base_price_mru?: number
          business_id?: string | null
          category?: string
          city?: string
          created_at?: string
          description?: string
          id?: string
          owner_id?: string
          status?: Database["public"]["Enums"]["brokerage_listing_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brokerage_listings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      brokerage_promotions: {
        Row: {
          budget_mru: number
          created_at: string
          duration_days: number
          ends_at: string | null
          id: string
          placement: Database["public"]["Enums"]["brokerage_promotion_placement"]
          public_offer_id: string
          requested_by: string
          reviewed_at: string | null
          reviewed_by: string | null
          starts_at: string | null
          status: Database["public"]["Enums"]["brokerage_promotion_status"]
        }
        ComputedFields: never
        Insert: {
          budget_mru?: number
          created_at?: string
          duration_days: number
          ends_at?: string | null
          id?: string
          placement?: Database["public"]["Enums"]["brokerage_promotion_placement"]
          public_offer_id: string
          requested_by: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          starts_at?: string | null
          status?: Database["public"]["Enums"]["brokerage_promotion_status"]
        }
        Update: {
          budget_mru?: number
          created_at?: string
          duration_days?: number
          ends_at?: string | null
          id?: string
          placement?: Database["public"]["Enums"]["brokerage_promotion_placement"]
          public_offer_id?: string
          requested_by?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          starts_at?: string | null
          status?: Database["public"]["Enums"]["brokerage_promotion_status"]
        }
        Relationships: [
          {
            foreignKeyName: "brokerage_promotions_public_offer_id_fkey"
            columns: ["public_offer_id"]
            isOneToOne: false
            referencedRelation: "brokerage_public_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_promotions_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_promotions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      brokerage_public_offers: {
        Row: {
          agreement_id: string
          broker_display_name: string
          broker_id: string
          category: string
          city: string
          created_at: string
          description: string
          display_price_mru: number
          id: string
          is_active: boolean
          listing_id: string
          owner_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agreement_id: string
          broker_display_name: string
          broker_id: string
          category: string
          city: string
          created_at?: string
          description?: string
          display_price_mru: number
          id?: string
          is_active?: boolean
          listing_id: string
          owner_id: string
          title: string
          updated_at?: string
        }
        Update: {
          agreement_id?: string
          broker_display_name?: string
          broker_id?: string
          category?: string
          city?: string
          created_at?: string
          description?: string
          display_price_mru?: number
          id?: string
          is_active?: boolean
          listing_id?: string
          owner_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brokerage_public_offers_agreement_id_fkey"
            columns: ["agreement_id"]
            isOneToOne: true
            referencedRelation: "brokerage_agreements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_public_offers_broker_id_fkey"
            columns: ["broker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_public_offers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "brokerage_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_public_offers_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      business_members: {
        Row: {
          business_id: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["business_member_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["business_member_role"]
          user_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["business_member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_members_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      business_referrals: {
        Row: {
          business_id: string
          created_at: string
          id: string
          qualified_at: string | null
          qualified_operation_id: string | null
          referral_code: string
          referrer_business_id: string | null
          referrer_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          qualified_at?: string | null
          qualified_operation_id?: string | null
          referral_code: string
          referrer_business_id?: string | null
          referrer_id: string
          status?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          qualified_at?: string | null
          qualified_operation_id?: string | null
          referral_code?: string
          referrer_business_id?: string | null
          referrer_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_referrals_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_referrals_qualified_operation_id_fkey"
            columns: ["qualified_operation_id"]
            isOneToOne: false
            referencedRelation: "operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_referrals_referrer_business_id_fkey"
            columns: ["referrer_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          business_type: string
          city: string
          created_at: string
          description: string
          id: string
          is_active: boolean
          name: string
          owner_id: string
          phone: string
          referral_code: string
          referred_by: string | null
          referred_by_business_id: string | null
          slug: string
          updated_at: string
          verification_level: number
        }
        ComputedFields: never
        Insert: {
          business_type: string
          city?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name: string
          owner_id: string
          phone?: string
          referral_code?: string
          referred_by?: string | null
          referred_by_business_id?: string | null
          slug: string
          updated_at?: string
          verification_level?: number
        }
        Update: {
          business_type?: string
          city?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name?: string
          owner_id?: string
          phone?: string
          referral_code?: string
          referred_by?: string | null
          referred_by_business_id?: string | null
          slug?: string
          updated_at?: string
          verification_level?: number
        }
        Relationships: [
          {
            foreignKeyName: "businesses_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "businesses_referred_by_business_id_fkey"
            columns: ["referred_by_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "businesses_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_refunds: {
        Row: {
          amount_mru: number
          created_at: string
          id: string
          operation_id: string
          reference: string
          refunded_by: string
        }
        ComputedFields: never
        Insert: {
          amount_mru: number
          created_at?: string
          id?: string
          operation_id: string
          reference: string
          refunded_by: string
        }
        Update: {
          amount_mru?: number
          created_at?: string
          id?: string
          operation_id?: string
          reference?: string
          refunded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_refunds_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: true
            referencedRelation: "operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_refunds_refunded_by_fkey"
            columns: ["refunded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name_ar: string
          name_en: string
          name_fr: string
          sector: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name_ar: string
          name_en: string
          name_fr: string
          sector: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name_ar?: string
          name_en?: string
          name_fr?: string
          sector?: string
          slug?: string
        }
        Relationships: []
      }
      cities: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name_ar: string
          name_fr: string
          slug: string
          wilaya_ar: string
          wilaya_fr: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name_ar: string
          name_fr: string
          slug: string
          wilaya_ar: string
          wilaya_fr: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name_ar?: string
          name_fr?: string
          slug?: string
          wilaya_ar?: string
          wilaya_fr?: string
        }
        Relationships: []
      }
      deal_commissions: {
        Row: {
          created_at: string
          customer_referral_amount_mru: number
          eligible_amount_mru: number
          id: string
          ledger_transaction_id: string
          merchant_referral_amount_mru: number
          operation_id: string
          platform_amount_mru: number
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_referral_amount_mru?: number
          eligible_amount_mru: number
          id?: string
          ledger_transaction_id: string
          merchant_referral_amount_mru?: number
          operation_id: string
          platform_amount_mru: number
          status?: string
        }
        Update: {
          created_at?: string
          customer_referral_amount_mru?: number
          eligible_amount_mru?: number
          id?: string
          ledger_transaction_id?: string
          merchant_referral_amount_mru?: number
          operation_id?: string
          platform_amount_mru?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "deal_commissions_ledger_transaction_id_fkey"
            columns: ["ledger_transaction_id"]
            isOneToOne: true
            referencedRelation: "ledger_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_commissions_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "operations"
            referencedColumns: ["id"]
          },
        ]
      }
      drivers: {
        Row: {
          company_id: string
          created_at: string
          full_name: string
          id: string
          is_active: boolean
          is_verified: boolean
          license_number: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          full_name: string
          id?: string
          is_active?: boolean
          is_verified?: boolean
          license_number: string
          user_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          full_name?: string
          id?: string
          is_active?: boolean
          is_verified?: boolean
          license_number?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "drivers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "transport_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drivers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_accounts: {
        Row: {
          account_type: string
          code: string
          created_at: string
          currency: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          account_type: string
          code: string
          created_at?: string
          currency?: string
          id?: string
          name: string
        }
        Update: {
          account_type?: string
          code?: string
          created_at?: string
          currency?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      ledger_entries: {
        Row: {
          account_id: string
          created_at: string
          credit_mru: number
          debit_mru: number
          id: string
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          credit_mru?: number
          debit_mru?: number
          id?: string
          transaction_id: string
        }
        Update: {
          account_id?: string
          created_at?: string
          credit_mru?: number
          debit_mru?: number
          id?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ledger_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "ledger_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_transactions: {
        Row: {
          created_at: string
          id: string
          kind: string
          operation_id: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          operation_id: string
          reference: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          operation_id?: string
          reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_transactions_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "operations"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_offers: {
        Row: {
          amount_mru: number
          buyer_id: string
          created_at: string
          id: string
          message: string
          product_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_mru: number
          buyer_id: string
          created_at?: string
          id?: string
          message?: string
          product_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_mru?: number
          buyer_id?: string
          created_at?: string
          id?: string
          message?: string
          product_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_offers_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_offers_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_accounts: {
        Row: {
          available_points: number
          pending_points: number
          redeemed_points: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          available_points?: number
          pending_points?: number
          redeemed_points?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          available_points?: number
          pending_points?: number
          redeemed_points?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_transactions: {
        Row: {
          created_at: string
          description: string
          id: string
          kind: string
          operation_id: string | null
          points: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          kind: string
          operation_id?: string | null
          points: number
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          kind?: string
          operation_id?: string | null
          points?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_transactions_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          appointments_enabled: boolean
          browser_enabled: boolean
          email_enabled: boolean
          financial_enabled: boolean
          marketing_enabled: boolean
          operations_enabled: boolean
          quiet_end: string | null
          quiet_start: string | null
          reminder_offsets_minutes: number[]
          timezone: string
          updated_at: string
          user_id: string
          whatsapp_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          appointments_enabled?: boolean
          browser_enabled?: boolean
          email_enabled?: boolean
          financial_enabled?: boolean
          marketing_enabled?: boolean
          operations_enabled?: boolean
          quiet_end?: string | null
          quiet_start?: string | null
          reminder_offsets_minutes?: number[]
          timezone?: string
          updated_at?: string
          user_id: string
          whatsapp_enabled?: boolean
        }
        Update: {
          appointments_enabled?: boolean
          browser_enabled?: boolean
          email_enabled?: boolean
          financial_enabled?: boolean
          marketing_enabled?: boolean
          operations_enabled?: boolean
          quiet_end?: string | null
          quiet_start?: string | null
          reminder_offsets_minutes?: number[]
          timezone?: string
          updated_at?: string
          user_id?: string
          whatsapp_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_url: string | null
          body: string
          category: string
          created_at: string
          hidden_at: string | null
          id: string
          kind: string
          operation_id: string | null
          priority: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          body?: string
          category?: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          kind?: string
          operation_id?: string | null
          priority?: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          body?: string
          category?: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          kind?: string
          operation_id?: string | null
          priority?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      operation_events: {
        Row: {
          actor_id: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["operation_status"] | null
          id: string
          note: string
          operation_id: string
          to_status: Database["public"]["Enums"]["operation_status"]
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["operation_status"] | null
          id?: string
          note?: string
          operation_id: string
          to_status: Database["public"]["Enums"]["operation_status"]
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["operation_status"] | null
          id?: string
          note?: string
          operation_id?: string
          to_status?: Database["public"]["Enums"]["operation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "operation_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operation_events_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "operations"
            referencedColumns: ["id"]
          },
        ]
      }
      operations: {
        Row: {
          amount_mru: number
          business_id: string | null
          created_at: string
          currency: string
          customer_id: string
          financial_status: string
          id: string
          operation_type: Database["public"]["Enums"]["operation_type"]
          reference: string
          source_id: string
          status: Database["public"]["Enums"]["operation_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_mru: number
          business_id?: string | null
          created_at?: string
          currency?: string
          customer_id: string
          financial_status?: string
          id?: string
          operation_type: Database["public"]["Enums"]["operation_type"]
          reference?: string
          source_id: string
          status: Database["public"]["Enums"]["operation_status"]
          updated_at?: string
        }
        Update: {
          amount_mru?: number
          business_id?: string | null
          created_at?: string
          currency?: string
          customer_id?: string
          financial_status?: string
          id?: string
          operation_type?: Database["public"]["Enums"]["operation_type"]
          reference?: string
          source_id?: string
          status?: Database["public"]["Enums"]["operation_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "operations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          unit_price_mru: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          unit_price_mru: number
        }
        Update: {
          id?: string
          order_id?: string
          product_id?: string
          product_name?: string
          quantity?: number
          unit_price_mru?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          customer_id: string
          delivery_address: string
          id: string
          notes: string
          order_number: string
          payment_method: string
          payment_status: string
          status: Database["public"]["Enums"]["operation_status"]
          store_id: string
          total_mru: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          delivery_address?: string
          id?: string
          notes?: string
          order_number?: string
          payment_method?: string
          payment_status?: string
          status?: Database["public"]["Enums"]["operation_status"]
          store_id: string
          total_mru?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          delivery_address?: string
          id?: string
          notes?: string
          order_number?: string
          payment_method?: string
          payment_status?: string
          status?: Database["public"]["Enums"]["operation_status"]
          store_id?: string
          total_mru?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_collections: {
        Row: {
          amount_mru: number
          collected_by: string
          created_at: string
          id: string
          method: string
          operation_id: string
          reference: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_mru: number
          collected_by: string
          created_at?: string
          id?: string
          method?: string
          operation_id: string
          reference: string
          status?: string
        }
        Update: {
          amount_mru?: number
          collected_by?: string
          created_at?: string
          id?: string
          method?: string
          operation_id?: string
          reference?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_collections_collected_by_fkey"
            columns: ["collected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_collections_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "operations"
            referencedColumns: ["id"]
          },
        ]
      }
      point_policies: {
        Row: {
          daily_transfer_limit: number
          id: boolean
          minimum_transfer: number
          monthly_transfer_limit: number
          redemption_enabled: boolean
          redemption_mru_per_point: number
          transfer_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          daily_transfer_limit?: number
          id?: boolean
          minimum_transfer?: number
          monthly_transfer_limit?: number
          redemption_enabled?: boolean
          redemption_mru_per_point?: number
          transfer_enabled?: boolean
          updated_at?: string
        }
        Update: {
          daily_transfer_limit?: number
          id?: boolean
          minimum_transfer?: number
          monthly_transfer_limit?: number
          redemption_enabled?: boolean
          redemption_mru_per_point?: number
          transfer_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      point_recipient_lookup_limits: {
        Row: {
          attempts: number
          user_id: string
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          user_id: string
          window_started_at?: string
        }
        Update: {
          attempts?: number
          user_id?: string
          window_started_at?: string
        }
        Relationships: []
      }
      point_redemptions: {
        Row: {
          amount_mru: number
          bankily_phone: string
          created_at: string
          failure_reason: string | null
          id: string
          idempotency_key: string
          operation_id: string | null
          points: number
          provider: string
          provider_reference: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_mru: number
          bankily_phone: string
          created_at?: string
          failure_reason?: string | null
          id?: string
          idempotency_key: string
          operation_id?: string | null
          points: number
          provider?: string
          provider_reference?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount_mru?: number
          bankily_phone?: string
          created_at?: string
          failure_reason?: string | null
          id?: string
          idempotency_key?: string
          operation_id?: string | null
          points?: number
          provider?: string
          provider_reference?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "point_redemptions_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: true
            referencedRelation: "operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "point_redemptions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "point_redemptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      point_transfer_approvals: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          points: number
          purpose: string
          recipient_id: string
          sender_id: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          points: number
          purpose: string
          recipient_id: string
          sender_id: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          points?: number
          purpose?: string
          recipient_id?: string
          sender_id?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "point_transfer_approvals_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "point_transfer_approvals_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      point_transfers: {
        Row: {
          created_at: string
          id: string
          idempotency_key: string
          points: number
          recipient_id: string
          reference: string
          request_hash: string
          sender_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          idempotency_key: string
          points: number
          recipient_id: string
          reference?: string
          request_hash: string
          sender_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          idempotency_key?: string
          points?: number
          recipient_id?: string
          reference?: string
          request_hash?: string
          sender_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "point_transfers_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "point_transfers_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          attributes: NonNullable<Json>
          category_id: string | null
          compare_at_price_mru: number | null
          condition: string
          created_at: string
          description: string
          id: string
          image_url: string | null
          is_active: boolean
          media_urls: string[]
          name: string
          price_mru: number
          sale_type: string
          stock: number
          store_id: string
          unit: string
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          attributes?: NonNullable<Json>
          category_id?: string | null
          compare_at_price_mru?: number | null
          condition?: string
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          media_urls?: string[]
          name: string
          price_mru: number
          sale_type?: string
          stock?: number
          store_id: string
          unit?: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          attributes?: NonNullable<Json>
          category_id?: string | null
          compare_at_price_mru?: number | null
          condition?: string
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          media_urls?: string[]
          name?: string
          price_mru?: number
          sale_type?: string
          stock?: number
          store_id?: string
          unit?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          city: string
          created_at: string
          full_name: string
          id: string
          phone: string | null
          preferred_language: string
          referral_code: string
          referred_by: string | null
          terms_accepted_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          city?: string
          created_at?: string
          full_name?: string
          id: string
          phone?: string | null
          preferred_language?: string
          referral_code?: string
          referred_by?: string | null
          terms_accepted_at?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          city?: string
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          preferred_language?: string
          referral_code?: string
          referred_by?: string | null
          terms_accepted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      queue_tickets: {
        Row: {
          completed_at: string | null
          created_at: string
          customer_id: string
          estimated_minutes: number
          id: string
          queue_id: string
          served_at: string | null
          skip_reason: string | null
          status: string
          ticket_number: number
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          customer_id: string
          estimated_minutes?: number
          id?: string
          queue_id: string
          served_at?: string | null
          skip_reason?: string | null
          status?: string
          ticket_number: number
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          customer_id?: string
          estimated_minutes?: number
          id?: string
          queue_id?: string
          served_at?: string | null
          skip_reason?: string | null
          status?: string
          ticket_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "queue_tickets_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "queue_tickets_queue_id_fkey"
            columns: ["queue_id"]
            isOneToOne: false
            referencedRelation: "service_queues"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          qualified_at: string | null
          qualified_operation_id: string | null
          referee_id: string
          referrer_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          qualified_at?: string | null
          qualified_operation_id?: string | null
          referee_id: string
          referrer_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          qualified_at?: string | null
          qualified_operation_id?: string | null
          referee_id?: string
          referrer_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_qualified_operation_id_fkey"
            columns: ["qualified_operation_id"]
            isOneToOne: true
            referencedRelation: "operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referee_id_fkey"
            columns: ["referee_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reminders: {
        Row: {
          created_at: string
          description: string
          id: string
          last_triggered_at: string | null
          latitude: number | null
          location_enabled: boolean
          longitude: number | null
          operation_id: string | null
          radius_meters: number
          recurrence: string
          remind_at: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          last_triggered_at?: string | null
          latitude?: number | null
          location_enabled?: boolean
          longitude?: number | null
          operation_id?: string | null
          radius_meters?: number
          recurrence?: string
          remind_at: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          last_triggered_at?: string | null
          latitude?: number | null
          location_enabled?: boolean
          longitude?: number | null
          operation_id?: string | null
          radius_meters?: number
          recurrence?: string
          remind_at?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminders_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: false
            referencedRelation: "operations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_bookings: {
        Row: {
          created_at: string
          customer_id: string
          deposit_mru: number
          ends_at: string
          id: string
          item_id: string
          starts_at: string
          status: Database["public"]["Enums"]["operation_status"]
          total_mru: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          deposit_mru?: number
          ends_at: string
          id?: string
          item_id: string
          starts_at: string
          status?: Database["public"]["Enums"]["operation_status"]
          total_mru: number
        }
        Update: {
          created_at?: string
          customer_id?: string
          deposit_mru?: number
          ends_at?: string
          id?: string
          item_id?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["operation_status"]
          total_mru?: number
        }
        Relationships: [
          {
            foreignKeyName: "rental_bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rental_bookings_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "rental_items"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_items: {
        Row: {
          attributes: NonNullable<Json>
          business_id: string
          category_id: string | null
          city: string
          created_at: string
          deposit_mru: number
          description: string
          id: string
          image_url: string | null
          is_active: boolean
          media_urls: string[]
          name: string
          price_per_day_mru: number
          price_per_hour_mru: number | null
          price_per_month_mru: number | null
          price_per_week_mru: number | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          attributes?: NonNullable<Json>
          business_id: string
          category_id?: string | null
          city?: string
          created_at?: string
          deposit_mru?: number
          description?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          media_urls?: string[]
          name: string
          price_per_day_mru: number
          price_per_hour_mru?: number | null
          price_per_month_mru?: number | null
          price_per_week_mru?: number | null
          video_url?: string | null
        }
        Update: {
          attributes?: NonNullable<Json>
          business_id?: string
          category_id?: string | null
          city?: string
          created_at?: string
          deposit_mru?: number
          description?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          media_urls?: string[]
          name?: string
          price_per_day_mru?: number
          price_per_hour_mru?: number | null
          price_per_month_mru?: number | null
          price_per_week_mru?: number | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rental_items_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rental_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_rules: {
        Row: {
          created_at: string
          ends_at: string | null
          id: string
          is_active: boolean
          minimum_amount_mru: number
          name: string
          operation_type: Database["public"]["Enums"]["operation_type"] | null
          points: number
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          minimum_amount_mru?: number
          name: string
          operation_type?: Database["public"]["Enums"]["operation_type"] | null
          points: number
          starts_at?: string
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          minimum_amount_mru?: number
          name?: string
          operation_type?: Database["public"]["Enums"]["operation_type"] | null
          points?: number
          starts_at?: string
        }
        Relationships: []
      }
      routes: {
        Row: {
          company_id: string
          created_at: string
          destination: string
          id: string
          is_active: boolean
          origin: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          destination: string
          id?: string
          is_active?: boolean
          origin: string
        }
        Update: {
          company_id?: string
          created_at?: string
          destination?: string
          id?: string
          is_active?: boolean
          origin?: string
        }
        Relationships: [
          {
            foreignKeyName: "routes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "transport_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      service_queues: {
        Row: {
          average_service_minutes: number
          business_id: string
          created_at: string
          current_number: number
          id: string
          name: string
          next_number: number
          service_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          average_service_minutes?: number
          business_id: string
          created_at?: string
          current_number?: number
          id?: string
          name: string
          next_number?: number
          service_id?: string | null
          status?: string
        }
        Update: {
          average_service_minutes?: number
          business_id?: string
          created_at?: string
          current_number?: number
          id?: string
          name?: string
          next_number?: number
          service_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_queues_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_queues_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          business_id: string
          category_id: string | null
          city: string
          created_at: string
          description: string
          duration_minutes: number
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          price_mru: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          category_id?: string | null
          city?: string
          created_at?: string
          description?: string
          duration_minutes?: number
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          price_mru: number
        }
        Update: {
          business_id?: string
          category_id?: string | null
          city?: string
          created_at?: string
          description?: string
          duration_minutes?: number
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          price_mru?: number
        }
        Relationships: [
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          address: string
          business_id: string
          category_id: string | null
          city: string
          created_at: string
          description: string
          id: string
          is_active: boolean
          name: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          business_id: string
          category_id?: string | null
          city?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name: string
          phone?: string
        }
        Update: {
          address?: string
          business_id?: string
          category_id?: string | null
          city?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name?: string
          phone?: string
        }
        Relationships: [
          {
            foreignKeyName: "stores_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stores_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          admin_response: string | null
          category: string
          created_at: string
          id: string
          message: string
          reference: string
          responded_by: string | null
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_response?: string | null
          category: string
          created_at?: string
          id?: string
          message: string
          reference?: string
          responded_by?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_response?: string | null
          category?: string
          created_at?: string
          id?: string
          message?: string
          reference?: string
          responded_by?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_responded_by_fkey"
            columns: ["responded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_companies: {
        Row: {
          business_id: string
          created_at: string
          id: string
          is_active: boolean
          license_number: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          license_number?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          license_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_companies_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_bookings: {
        Row: {
          checked_in_at: string | null
          created_at: string
          customer_id: string
          id: string
          passenger_name: string
          price_mru: number
          seat_number: number
          status: Database["public"]["Enums"]["operation_status"]
          trip_id: string
        }
        ComputedFields: never
        Insert: {
          checked_in_at?: string | null
          created_at?: string
          customer_id: string
          id?: string
          passenger_name: string
          price_mru: number
          seat_number: number
          status?: Database["public"]["Enums"]["operation_status"]
          trip_id: string
        }
        Update: {
          checked_in_at?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          passenger_name?: string
          price_mru?: number
          seat_number?: number
          status?: Database["public"]["Enums"]["operation_status"]
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_bookings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trips: {
        Row: {
          arrival_at: string | null
          created_at: string
          departure_at: string
          driver_id: string | null
          id: string
          price_mru: number
          route_id: string
          seats_available: number
          status: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          arrival_at?: string | null
          created_at?: string
          departure_at: string
          driver_id?: string | null
          id?: string
          price_mru: number
          route_id: string
          seats_available: number
          status?: string
          vehicle_id: string
        }
        Update: {
          arrival_at?: string | null
          created_at?: string
          departure_at?: string
          driver_id?: string | null
          id?: string
          price_mru?: number
          route_id?: string
          seats_available?: number
          status?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trips_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trips_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trips_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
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
      vehicles: {
        Row: {
          capacity: number
          company_id: string
          created_at: string
          id: string
          is_active: boolean
          registration_number: string
          vehicle_type: string
        }
        ComputedFields: never
        Insert: {
          capacity: number
          company_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          registration_number: string
          vehicle_type?: string
        }
        Update: {
          capacity?: number
          company_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          registration_number?: string
          vehicle_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "transport_companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      advance_queue: {
        Args: { p_action: string; p_queue_id: string; p_reason?: string }
        Returns: string
      }
      book_appointment: {
        Args: { p_notes?: string; p_service_id: string; p_starts_at: string }
        Returns: string
      }
      book_rental: {
        Args: { p_ends_at: string; p_item_id: string; p_starts_at: string }
        Returns: string
      }
      book_trip: {
        Args: {
          p_passenger_name: string
          p_seat_number: number
          p_trip_id: string
        }
        Returns: string
      }
      bootstrap_super_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_manage_brokerage_public_offer: {
        Args: { p_public_offer_id: string }
        Returns: boolean
      }
      cancel_queue_ticket: { Args: { p_ticket_id: string }; Returns: string }
      close_deal_commission: {
        Args: { p_operation_id: string; p_reference: string }
        Returns: string
      }
      create_business_with_referral: {
        Args: {
          p_business_type: string
          p_city?: string
          p_description?: string
          p_name: string
          p_phone?: string
          p_referral_code?: string
          p_slug: string
        }
        Returns: string
      }
      execute_point_transfer: {
        Args: { p_approval_id: string; p_idempotency_key: string }
        Returns: string
      }
      get_brokerage_listing_base_price: {
        Args: { p_listing_id: string }
        Returns: number
      }
      grant_staff_role: {
        Args: {
          p_role: Database["public"]["Enums"]["app_role"]
          p_user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hide_notification: {
        Args: { p_notification_id: string }
        Returns: boolean
      }
      is_business_owner: { Args: { _business_id: string }; Returns: boolean }
      join_queue: { Args: { p_queue_id: string }; Returns: string }
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      mark_notification_read: {
        Args: { p_notification_id: string }
        Returns: boolean
      }
      place_order: {
        Args: {
          p_delivery_address?: string
          p_items: Json
          p_notes?: string
          p_store_id: string
        }
        Returns: string
      }
      record_cash_collection: {
        Args: {
          p_amount_mru: number
          p_operation_id: string
          p_reference: string
        }
        Returns: string
      }
      record_cash_refund: {
        Args: { p_operation_id: string; p_reference: string }
        Returns: string
      }
      request_brokerage_promotion: {
        Args: {
          p_budget_mru?: number
          p_duration_days: number
          p_placement: Database["public"]["Enums"]["brokerage_promotion_placement"]
          p_public_offer_id: string
        }
        Returns: string
      }
      request_point_redemption: {
        Args: {
          p_approval_id: string
          p_bankily_phone: string
          p_idempotency_key: string
        }
        Returns: string
      }
      resolve_point_recipient: {
        Args: { p_identifier: string }
        Returns: {
          full_name: string
          id: string
          referral_code: string
        }[]
      }
      respond_brokerage_proposal: {
        Args: { p_accept: boolean; p_agreement_id: string }
        Returns: string
      }
      respond_listing_offer: {
        Args: { p_offer_id: string; p_status: string }
        Returns: string
      }
      respond_support_ticket: {
        Args: { p_response: string; p_status: string; p_ticket_id: string }
        Returns: string
      }
      review_point_redemption: {
        Args: {
          p_reason?: string
          p_redemption_id: string
          p_reference: string
          p_status: string
        }
        Returns: string
      }
      set_brokerage_offer_active: {
        Args: { p_is_active: boolean; p_public_offer_id: string }
        Returns: string
      }
      submit_brokerage_proposal: {
        Args: {
          p_broker_id?: string
          p_listing_id: string
          p_pricing_model: Database["public"]["Enums"]["brokerage_pricing_model"]
          p_pricing_value: number
        }
        Returns: string
      }
      transition_operation: {
        Args: {
          p_note?: string
          p_operation_id: string
          p_status: Database["public"]["Enums"]["operation_status"]
        }
        Returns: string
      }
    }
    Enums: {
      app_role:
        | "customer"
        | "seller"
        | "service_provider"
        | "equipment_owner"
        | "transport_company"
        | "driver"
        | "platform_admin"
        | "super_admin"
        | "moderator_ads"
        | "moderator_merchants"
        | "moderator_services"
        | "moderator_transport"
        | "moderator_disputes"
        | "moderator_support"
        | "moderator_finance"
      brokerage_agreement_status:
        | "pending"
        | "active"
        | "rejected"
        | "withdrawn"
        | "completed"
      brokerage_listing_status: "open" | "paused" | "closed"
      brokerage_pricing_model:
        | "fixed_commission"
        | "percentage_commission"
        | "fixed_markup"
        | "percentage_markup"
      brokerage_promotion_placement: "featured" | "homepage" | "category"
      brokerage_promotion_status:
        | "pending_review"
        | "approved"
        | "active"
        | "rejected"
        | "expired"
      business_member_role:
        | "owner"
        | "manager"
        | "accountant"
        | "sales_agent"
        | "booking_agent"
        | "transport_agent"
        | "employee"
        | "read_only"
      operation_status:
        | "created"
        | "pending"
        | "confirmed"
        | "paid"
        | "in_progress"
        | "completed"
        | "cancelled"
        | "refunded"
        | "disputed"
      operation_type:
        | "order"
        | "appointment"
        | "rental"
        | "trip"
        | "points_redemption"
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
      app_role: [
        "customer",
        "seller",
        "service_provider",
        "equipment_owner",
        "transport_company",
        "driver",
        "platform_admin",
        "super_admin",
        "moderator_ads",
        "moderator_merchants",
        "moderator_services",
        "moderator_transport",
        "moderator_disputes",
        "moderator_support",
        "moderator_finance",
      ],
      brokerage_agreement_status: [
        "pending",
        "active",
        "rejected",
        "withdrawn",
        "completed",
      ],
      brokerage_listing_status: ["open", "paused", "closed"],
      brokerage_pricing_model: [
        "fixed_commission",
        "percentage_commission",
        "fixed_markup",
        "percentage_markup",
      ],
      brokerage_promotion_placement: ["featured", "homepage", "category"],
      brokerage_promotion_status: [
        "pending_review",
        "approved",
        "active",
        "rejected",
        "expired",
      ],
      business_member_role: [
        "owner",
        "manager",
        "accountant",
        "sales_agent",
        "booking_agent",
        "transport_agent",
        "employee",
        "read_only",
      ],
      operation_status: [
        "created",
        "pending",
        "confirmed",
        "paid",
        "in_progress",
        "completed",
        "cancelled",
        "refunded",
        "disputed",
      ],
      operation_type: [
        "order",
        "appointment",
        "rental",
        "trip",
        "points_redemption",
      ],
    },
  },
} as const
