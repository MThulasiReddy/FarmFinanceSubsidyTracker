# Database Schema — Farm Finance & Subsidy Tracker

All monetary columns use `NUMERIC(12, 2)` in PostgreSQL (`DecimalField(max_digits=12, decimal_places=2)` in Django ORM). All tables include `created_at` and `updated_at` timestamps.

## Entity Overview

1. **accounts_user** (`accounts.User`)
   - `id` (PK)
   - `email` (UNIQUE, indexed)
   - `username` (UNIQUE)
   - `full_name`
   - `role` (`farmer` | `admin`)
   - `password` (Django PBKDF2/Argon2 hash)
   - `is_active`, `is_staff`, `is_superuser`, `date_joined`
   - `created_at`, `updated_at`

2. **farmers_farmerprofile** (`farmers.FarmerProfile`)
   - `id` (PK)
   - `user_id` (OneToOne -> `accounts_user.id`, CASCADE)
   - `phone`, `address`, `state`, `district`
   - `total_land_acres` (`NUMERIC(8, 2)`)
   - `farmer_category` (`marginal` | `small` | `semi_medium` | `medium` | `large`)
   - `primary_crops`
   - `created_at`, `updated_at`

3. **farms_farm** (`farms.Farm`)
   - `id` (PK)
   - `farmer_id` (FK -> `farmers_farmerprofile.id`, CASCADE, indexed)
   - `name`, `location`
   - `area_acres` (`NUMERIC(8, 2)`)
   - `soil_type` (`alluvial` | `black` | `red` | `laterite` | `loamy` | `sandy` | `clay` | `other`)
   - `irrigation_source`
   - `created_at`, `updated_at`

4. **crops_crop** (`crops.Crop`)
   - `id` (PK)
   - `farm_id` (FK -> `farms_farm.id`, CASCADE, indexed)
   - `name`
   - `season` (`kharif` | `rabi` | `zaid` | `perennial`)
   - `sowing_date` (DATE)
   - `expected_harvest_date` (DATE)
   - `actual_harvest_date` (DATE, nullable)
   - `quantity_produced` (`NUMERIC(10, 2)`, nullable)
   - `measurement_unit` (`kg` | `quintal` | `ton`)
   - `notes`
   - `created_at`, `updated_at`

5. **transactions_transaction** (`transactions.Transaction`)
   - `id` (PK)
   - `farmer_id` (FK -> `farmers_farmerprofile.id`, CASCADE, indexed)
   - `farm_id` (FK -> `farms_farm.id`, SET_NULL, nullable, indexed)
   - `crop_id` (FK -> `crops_crop.id`, SET_NULL, nullable, indexed)
   - `transaction_type` (`income` | `expense`, indexed)
   - `category` (indexed)
   - `amount` (`NUMERIC(12, 2)`)
   - `transaction_date` (DATE, indexed)
   - `description`
   - `created_at`, `updated_at`

6. **loans_loan** (`loans.Loan`)
   - `id` (PK)
   - `farmer_id` (FK -> `farmers_farmerprofile.id`, CASCADE, indexed)
   - `farm_id` (FK -> `farms_farm.id`, SET_NULL, nullable)
   - `lender_name`, `loan_purpose`
   - `principal_amount` (`NUMERIC(12, 2)`)
   - `interest_rate` (`NUMERIC(5, 2)`)
   - `start_date`, `due_date`, `next_due_date` (DATE)
   - `repayment_frequency` (`monthly` | `quarterly` | `half_yearly` | `yearly` | `lump_sum`)
   - `installment_amount` (`NUMERIC(12, 2)`)
   - `total_repaid` (`NUMERIC(12, 2)`)
   - `outstanding_balance` (`NUMERIC(12, 2)`)
   - `status` (`active` | `overdue` | `completed`, indexed)
   - `notes`
   - `created_at`, `updated_at`

7. **loans_loanrepayment** (`loans.LoanRepayment`)
   - `id` (PK)
   - `loan_id` (FK -> `loans_loan.id`, CASCADE, indexed)
   - `amount` (`NUMERIC(12, 2)`)
   - `payment_date` (DATE, indexed)
   - `payment_method` (`bank_transfer` | `upi` | `cash` | `cheque` | `other`)
   - `reference_number`, `notes`
   - `created_at`, `updated_at`

8. **subsidies_governmentscheme** (`subsidies.GovernmentScheme`)
   - `id` (PK)
   - `name`, `scheme_code` (UNIQUE)
   - `description`, `eligibility_criteria`
   - `target_states` (comma-separated or blank for All India)
   - `eligible_categories` (comma-separated farmer categories or blank for All)
   - `min_land_acres`, `max_land_acres` (`NUMERIC(8, 2)`, nullable)
   - `max_benefit_amount` (`NUMERIC(12, 2)`)
   - `required_documents`
   - `open_date`, `close_date` (DATE, indexed)
   - `official_link`
   - `is_active` (BOOLEAN, indexed)
   - `created_at`, `updated_at`

9. **subsidies_subsidyapplication** (`subsidies.SubsidyApplication`)
   - `id` (PK)
   - `farmer_id` (FK -> `farmers_farmerprofile.id`, CASCADE, indexed)
   - `scheme_id` (FK -> `subsidies_governmentscheme.id`, CASCADE, indexed)
   - `farm_id` (FK -> `farms_farm.id`, SET_NULL, nullable)
   - `status` (`submitted` | `under_review` | `approved` | `rejected` | `disbursed`, indexed)
   - `requested_amount` (`NUMERIC(12, 2)`)
   - `approved_amount` (`NUMERIC(12, 2)`, nullable)
   - `farmer_notes`, `submitted_documents`, `admin_remarks`
   - `applied_at`, `reviewed_at`
   - `reviewed_by_id` (FK -> `accounts_user.id`, SET_NULL, nullable)
   - `created_at`, `updated_at`

10. **notifications_notification** (`notifications.Notification`)
    - `id` (PK)
    - `user_id` (FK -> `accounts_user.id`, CASCADE, indexed)
    - `notification_type` (`loan_due` | `loan_overdue` | `subsidy_deadline` | `application_status` | `general`)
    - `title`, `message`
    - `is_read` (BOOLEAN, indexed)
    - `related_model`, `related_id`, `alert_key` (UNIQUE per user when non-null to prevent duplicate alerts)
    - `created_at`, `updated_at`

11. **ai_advisor_aiconversationhistory** (`ai_advisor.AIConversationHistory`)
    - `id` (PK)
    - `farmer_id` (FK -> `farmers_farmerprofile.id`, CASCADE, indexed)
    - `role` (`user` | `assistant`)
    - `message`
    - `financial_context_snapshot` (JSONB)
    - `created_at`, `updated_at`
