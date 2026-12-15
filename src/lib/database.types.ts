
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "customers": {
                  Row: {
                    "address": string | null,"created_at": string,"id": string,"name": string,"notes": string | null,"phone": string,"store_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"id"?: string,"name": string,"notes"?: string | null,"phone": string,"store_id"?: string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"notes"?: string | null,"phone"?: string,"store_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount": number,"category": Database["public"]['Enums']["expense_category"],"created_at": string,"created_by": string | null,"description": string | null,"id": string,"spent_on": string,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category": Database["public"]['Enums']["expense_category"],"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"spent_on"?: string,"store_id"?: string
                  }
                  Update: {
                    "amount"?: number,"category"?: Database["public"]['Enums']["expense_category"],"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"spent_on"?: string,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"item_photos": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"kind": Database["public"]['Enums']["photo_kind"],"order_item_id": string,"storage_key": string,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["photo_kind"],"order_item_id": string,"storage_key": string,"store_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["photo_kind"],"order_item_id"?: string,"storage_key"?: string,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "item_photos_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "item_photos_order_item_id_store_id_fkey"
      columns: ["order_item_id","store_id"]
isOneToOne: false
      referencedRelation: "order_items"
      referencedColumns: ["id","store_id"]
    }
                  ]
                },"order_counters": {
                  Row: {
                    "day": string,"last_seq": number,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"last_seq"?: number,"store_id": string
                  }
                  Update: {
                    "day"?: string,"last_seq"?: number,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_counters_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"order_item_services": {
                  Row: {
                    "created_at": string,"estimated_days": number,"id": string,"line_total": number | null,"order_item_id": string,"qty": number,"service_id": string,"service_name": string,"store_id": string,"surcharge_rate": number,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"estimated_days"?: number,"id"?: string,"line_total"?: never,"order_item_id": string,"qty"?: number,"service_id": string,"service_name": string,"store_id"?: string,"surcharge_rate"?: number,"unit_price": number
                  }
                  Update: {
                    "created_at"?: string,"estimated_days"?: number,"id"?: string,"line_total"?: never,"order_item_id"?: string,"qty"?: number,"service_id"?: string,"service_name"?: string,"store_id"?: string,"surcharge_rate"?: number,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_item_services_order_item_id_store_id_fkey"
      columns: ["order_item_id","store_id"]
isOneToOne: false
      referencedRelation: "order_items"
      referencedColumns: ["id","store_id"]
    },{
      foreignKeyName: "order_item_services_service_id_store_id_fkey"
      columns: ["service_id","store_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id","store_id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "assigned_to": string | null,"brand": string | null,"color": string | null,"condition_agreed": boolean,"created_at": string,"done_at": string | null,"id": string,"initial_condition": string | null,"item_type": string,"order_id": string,"picked_up_at": string | null,"size": string | null,"status": Database["public"]['Enums']["item_status"],"store_id": string,"tag_code": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"brand"?: string | null,"color"?: string | null,"condition_agreed"?: boolean,"created_at"?: string,"done_at"?: string | null,"id"?: string,"initial_condition"?: string | null,"item_type": string,"order_id": string,"picked_up_at"?: string | null,"size"?: string | null,"status"?: Database["public"]['Enums']["item_status"],"store_id"?: string,"tag_code": string,"updated_at"?: string
                  }
                  Update: {
                    "assigned_to"?: string | null,"brand"?: string | null,"color"?: string | null,"condition_agreed"?: boolean,"created_at"?: string,"done_at"?: string | null,"id"?: string,"initial_condition"?: string | null,"item_type"?: string,"order_id"?: string,"picked_up_at"?: string | null,"size"?: string | null,"status"?: Database["public"]['Enums']["item_status"],"store_id"?: string,"tag_code"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_order_id_store_id_fkey"
      columns: ["order_id","store_id"]
isOneToOne: false
      referencedRelation: "order_summaries"
      referencedColumns: ["id","store_id"]
    },{
      foreignKeyName: "order_items_order_id_store_id_fkey"
      columns: ["order_id","store_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id","store_id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "cancelled_at": string | null,"created_at": string,"created_by": string | null,"customer_id": string,"discount": number,"estimated_done_on": string | null,"id": string,"is_express": boolean,"notes": string | null,"order_number": string,"public_token": string,"received_at": string,"store_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id": string,"discount"?: number,"estimated_done_on"?: string | null,"id"?: string,"is_express"?: boolean,"notes"?: string | null,"order_number": string,"public_token"?: string,"received_at"?: string,"store_id"?: string,"updated_at"?: string
                  }
                  Update: {
                    "cancelled_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string,"discount"?: number,"estimated_done_on"?: string | null,"id"?: string,"is_express"?: boolean,"notes"?: string | null,"order_number"?: string,"public_token"?: string,"received_at"?: string,"store_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_customer_id_store_id_fkey"
      columns: ["customer_id","store_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id","store_id"]
    },{
      foreignKeyName: "orders_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"created_at": string,"id": string,"method": Database["public"]['Enums']["payment_method"],"notes": string | null,"order_id": string,"paid_at": string,"received_by": string | null,"store_id": string,"type": Database["public"]['Enums']["payment_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"id"?: string,"method": Database["public"]['Enums']["payment_method"],"notes"?: string | null,"order_id": string,"paid_at"?: string,"received_by"?: string | null,"store_id"?: string,"type": Database["public"]['Enums']["payment_type"]
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"notes"?: string | null,"order_id"?: string,"paid_at"?: string,"received_by"?: string | null,"store_id"?: string,"type"?: Database["public"]['Enums']["payment_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_order_id_store_id_fkey"
      columns: ["order_id","store_id"]
isOneToOne: false
      referencedRelation: "order_summaries"
      referencedColumns: ["id","store_id"]
    },{
      foreignKeyName: "payments_order_id_store_id_fkey"
      columns: ["order_id","store_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id","store_id"]
    },{
      foreignKeyName: "payments_received_by_fkey"
      columns: ["received_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"full_name": string,"id": string,"is_active": boolean,"role": Database["public"]['Enums']["user_role"],"store_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name": string,"id": string,"is_active"?: boolean,"role": Database["public"]['Enums']["user_role"],"store_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"store_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"services": {
                  Row: {
                    "category": Database["public"]['Enums']["service_category"],"code": string,"created_at": string,"description": string | null,"estimated_days": number,"id": string,"is_active": boolean,"name": string,"price": number,"sort_order": number,"store_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": Database["public"]['Enums']["service_category"],"code": string,"created_at"?: string,"description"?: string | null,"estimated_days"?: number,"id"?: string,"is_active"?: boolean,"name": string,"price": number,"sort_order"?: number,"store_id"?: string,"updated_at"?: string
                  }
                  Update: {
                    "category"?: Database["public"]['Enums']["service_category"],"code"?: string,"created_at"?: string,"description"?: string | null,"estimated_days"?: number,"id"?: string,"is_active"?: boolean,"name"?: string,"price"?: number,"sort_order"?: number,"store_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "services_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"status_logs": {
                  Row: {
                    "changed_at": string,"changed_by": string | null,"from_status": Database["public"]['Enums']["item_status"] | null,"id": number,"note": string | null,"order_item_id": string,"store_id": string,"to_status": Database["public"]['Enums']["item_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"changed_by"?: string | null,"from_status"?: Database["public"]['Enums']["item_status"] | null,"id"?: never,"note"?: string | null,"order_item_id": string,"store_id": string,"to_status": Database["public"]['Enums']["item_status"]
                  }
                  Update: {
                    "changed_at"?: string,"changed_by"?: string | null,"from_status"?: Database["public"]['Enums']["item_status"] | null,"id"?: never,"note"?: string | null,"order_item_id"?: string,"store_id"?: string,"to_status"?: Database["public"]['Enums']["item_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "status_logs_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "status_logs_order_item_id_store_id_fkey"
      columns: ["order_item_id","store_id"]
isOneToOne: false
      referencedRelation: "order_items"
      referencedColumns: ["id","store_id"]
    }
                  ]
                },"stores": {
                  Row: {
                    "address": string | null,"created_at": string,"express_surcharge": number,"id": string,"name": string,"order_prefix": string,"payment_info": string | null,"phone": string | null,"pickup_reminder_days": number,"receipt_footer": string | null,"timezone": string,"updated_at": string,"wa_templates": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"express_surcharge"?: number,"id"?: string,"name": string,"order_prefix"?: string,"payment_info"?: string | null,"phone"?: string | null,"pickup_reminder_days"?: number,"receipt_footer"?: string | null,"timezone"?: string,"updated_at"?: string,"wa_templates"?: NonNullable<Json>
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"express_surcharge"?: number,"id"?: string,"name"?: string,"order_prefix"?: string,"payment_info"?: string | null,"phone"?: string | null,"pickup_reminder_days"?: number,"receipt_footer"?: string | null,"timezone"?: string,"updated_at"?: string,"wa_templates"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "order_summaries": {
                  Row: {
                    "balance": number | null,"cancelled_at": string | null,"customer_id": string,"customer_name": string,"customer_phone": string,"discount": number,"estimated_done_on": string | null,"id": string,"is_express": boolean,"items_finished": number | null,"items_picked_up": number | null,"items_total": number | null,"order_number": string,"order_status": string | null,"paid": number | null,"payment_status": string | null,"public_token": string,"received_at": string,"store_id": string,"subtotal": number | null,"total": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "orders_customer_id_store_id_fkey"
      columns: ["customer_id","store_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id","store_id"]
    },{
      foreignKeyName: "orders_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "add_item_photo":
{ Args: { "p_item_id": string,"p_kind": Database["public"]['Enums']["photo_kind"],"p_storage_key": string }; Returns: Json
                           },
"add_payment":
{ Args: { "p_amount": number,"p_is_refund"?: boolean,"p_method": Database["public"]['Enums']["payment_method"],"p_notes"?: string,"p_order_id": string }; Returns: Json
                           },
"create_order":
{ Args: { "p_customer_id": string,"p_discount"?: number,"p_is_express"?: boolean,"p_items": Json,"p_notes"?: string,"p_payment"?: Json }; Returns: Json
                           },
"delete_expense":
{ Args: { "p_id": string }; Returns: Json
                           },
"delete_item_photo":
{ Args: { "p_id": string }; Returns: Json
                           },
"delete_photo_records":
{ Args: { "p_ids": (string)[] }; Returns: number
                           },
"get_dashboard":
{ Args: { "p_from": string,"p_to": string }; Returns: Json
                           },
"get_public_status":
{ Args: { "p_token": string }; Returns: Json
                           },
"import_customers":
{ Args: { "p_rows": Json }; Returns: Json
                           },
"import_orders":
{ Args: { "p_orders": Json }; Returns: Json
                           },
"import_services":
{ Args: { "p_rows": Json }; Returns: Json
                           },
"list_staff":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"email": string,"full_name": string,"id": string,"is_active": boolean,"last_sign_in_at": string,"role": Database["public"]['Enums']["user_role"]
            }[]
                           },
"orphan_photo_objects":
{ Args: { "p_limit"?: number }; Returns: {
              "name": string
            }[]
                           },
"photos_due_for_cleanup":
{ Args: { "p_days"?: number,"p_limit"?: number }; Returns: {
              "id": string,"storage_key": string
            }[]
                           },
"save_customer":
{ Args: { "p_address"?: string,"p_id"?: string,"p_name": string,"p_notes"?: string,"p_phone": string }; Returns: Json
                           },
"save_expense":
{ Args: { "p_amount": number,"p_category": Database["public"]['Enums']["expense_category"],"p_description"?: string,"p_id"?: string,"p_spent_on"?: string }; Returns: Json
                           },
"save_service":
{ Args: { "p_category": Database["public"]['Enums']["service_category"],"p_code": string,"p_description"?: string,"p_estimated_days": number,"p_id"?: string,"p_is_active"?: boolean,"p_name": string,"p_price": number }; Returns: Json
                           },
"set_item_status":
{ Args: { "p_item_id": string,"p_note"?: string,"p_status": Database["public"]['Enums']["item_status"] }; Returns: Json
                           },
"update_staff":
{ Args: { "p_full_name": string,"p_id": string,"p_is_active": boolean,"p_role": Database["public"]['Enums']["user_role"] }; Returns: Json
                           },
"update_store_settings":
{ Args: { "p": Json }; Returns: Json
                           }
          }
          Enums: {
            "expense_category": "material"|"equipment"|"rent"|"salary"|"utility"|"marketing"|"other","item_status": "queued"|"in_progress"|"qc"|"done"|"picked_up"|"complaint"|"cancelled","payment_method": "cash"|"transfer"|"qris","payment_type": "dp"|"settlement"|"refund","photo_kind": "before"|"after"|"damage","service_category": "shoe"|"bag"|"other","user_role": "owner"|"cashier"|"technician"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "expense_category": ["material", "equipment", "rent", "salary", "utility", "marketing", "other"],"item_status": ["queued", "in_progress", "qc", "done", "picked_up", "complaint", "cancelled"],"payment_method": ["cash", "transfer", "qris"],"payment_type": ["dp", "settlement", "refund"],"photo_kind": ["before", "after", "damage"],"service_category": ["shoe", "bag", "other"],"user_role": ["owner", "cashier", "technician"]
          }
        }
} as const
