
-- Appointment status enum
CREATE TYPE public.appointment_status AS ENUM ('scheduled','confirmed','in_progress','completed','cancelled','no_show');
CREATE TYPE public.appointment_type AS ENUM ('consultation','follow_up','procedure','telemedicine','emergency');

-- APPOINTMENTS
CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scheduled_at timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 30,
  type public.appointment_type NOT NULL DEFAULT 'consultation',
  status public.appointment_status NOT NULL DEFAULT 'scheduled',
  reason text,
  room text,
  notes text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointments TO authenticated;
GRANT ALL ON public.appointments TO service_role;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Patients view own appointments" ON public.appointments
  FOR SELECT TO authenticated USING (
    patient_id = auth.uid()
    OR doctor_id = auth.uid()
    OR public.has_role(auth.uid(), 'hospital_admin')
    OR public.has_role(auth.uid(), 'super_admin')
    OR public.has_role(auth.uid(), 'receptionist')
    OR public.has_role(auth.uid(), 'nurse')
  );

CREATE POLICY "Patients create own appointments" ON public.appointments
  FOR INSERT TO authenticated WITH CHECK (
    patient_id = auth.uid()
    OR public.has_role(auth.uid(), 'receptionist')
    OR public.has_role(auth.uid(), 'hospital_admin')
    OR public.has_role(auth.uid(), 'super_admin')
  );

CREATE POLICY "Staff update appointments" ON public.appointments
  FOR UPDATE TO authenticated USING (
    doctor_id = auth.uid()
    OR patient_id = auth.uid()
    OR public.has_role(auth.uid(), 'receptionist')
    OR public.has_role(auth.uid(), 'hospital_admin')
    OR public.has_role(auth.uid(), 'super_admin')
    OR public.has_role(auth.uid(), 'nurse')
  );

CREATE POLICY "Staff delete appointments" ON public.appointments
  FOR DELETE TO authenticated USING (
    public.has_role(auth.uid(), 'receptionist')
    OR public.has_role(auth.uid(), 'hospital_admin')
    OR public.has_role(auth.uid(), 'super_admin')
  );

-- MEDICAL RECORDS
CREATE TABLE public.medical_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  visit_date timestamptz NOT NULL DEFAULT now(),
  chief_complaint text,
  symptoms text,
  diagnosis text,
  treatment_plan text,
  vitals jsonb DEFAULT '{}'::jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medical_records TO authenticated;
GRANT ALL ON public.medical_records TO service_role;
ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View own/treating medical records" ON public.medical_records
  FOR SELECT TO authenticated USING (
    patient_id = auth.uid()
    OR doctor_id = auth.uid()
    OR public.has_role(auth.uid(), 'hospital_admin')
    OR public.has_role(auth.uid(), 'super_admin')
    OR public.has_role(auth.uid(), 'nurse')
  );

CREATE POLICY "Doctors create medical records" ON public.medical_records
  FOR INSERT TO authenticated WITH CHECK (
    doctor_id = auth.uid() AND public.has_role(auth.uid(), 'doctor')
  );

CREATE POLICY "Doctors update own medical records" ON public.medical_records
  FOR UPDATE TO authenticated USING (
    doctor_id = auth.uid()
    OR public.has_role(auth.uid(), 'hospital_admin')
    OR public.has_role(auth.uid(), 'super_admin')
  );

-- PRESCRIPTIONS
CREATE TABLE public.prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  medical_record_id uuid REFERENCES public.medical_records(id) ON DELETE SET NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'active',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prescriptions TO authenticated;
GRANT ALL ON public.prescriptions TO service_role;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View related prescriptions" ON public.prescriptions
  FOR SELECT TO authenticated USING (
    patient_id = auth.uid()
    OR doctor_id = auth.uid()
    OR public.has_role(auth.uid(), 'pharmacist')
    OR public.has_role(auth.uid(), 'hospital_admin')
    OR public.has_role(auth.uid(), 'super_admin')
    OR public.has_role(auth.uid(), 'nurse')
  );

CREATE POLICY "Doctors create prescriptions" ON public.prescriptions
  FOR INSERT TO authenticated WITH CHECK (
    doctor_id = auth.uid() AND public.has_role(auth.uid(), 'doctor')
  );

CREATE POLICY "Doctors update own prescriptions" ON public.prescriptions
  FOR UPDATE TO authenticated USING (
    doctor_id = auth.uid()
    OR public.has_role(auth.uid(), 'pharmacist')
    OR public.has_role(auth.uid(), 'hospital_admin')
    OR public.has_role(auth.uid(), 'super_admin')
  );

-- PRESCRIPTION ITEMS
CREATE TABLE public.prescription_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prescription_id uuid NOT NULL REFERENCES public.prescriptions(id) ON DELETE CASCADE,
  medication text NOT NULL,
  dosage text NOT NULL,
  frequency text NOT NULL,
  duration text,
  instructions text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prescription_items TO authenticated;
GRANT ALL ON public.prescription_items TO service_role;
ALTER TABLE public.prescription_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Items inherit prescription access" ON public.prescription_items
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.prescriptions p WHERE p.id = prescription_id AND (
      p.patient_id = auth.uid() OR p.doctor_id = auth.uid()
      OR public.has_role(auth.uid(), 'pharmacist')
      OR public.has_role(auth.uid(), 'hospital_admin')
      OR public.has_role(auth.uid(), 'super_admin')
      OR public.has_role(auth.uid(), 'nurse')
    ))
  );

CREATE POLICY "Doctors manage items" ON public.prescription_items
  FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.prescriptions p WHERE p.id = prescription_id AND p.doctor_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM public.prescriptions p WHERE p.id = prescription_id AND p.doctor_id = auth.uid())
  );

-- Updated-at trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER appointments_touch BEFORE UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER medical_records_touch BEFORE UPDATE ON public.medical_records FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER prescriptions_touch BEFORE UPDATE ON public.prescriptions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Doctor directory helper: anyone authenticated can see doctor profiles (needed to pick a doctor)
-- profiles already allow authenticated SELECT all, so doctors are visible via JOIN to user_roles.

CREATE INDEX appointments_patient_idx ON public.appointments(patient_id, scheduled_at DESC);
CREATE INDEX appointments_doctor_idx ON public.appointments(doctor_id, scheduled_at DESC);
CREATE INDEX medical_records_patient_idx ON public.medical_records(patient_id, visit_date DESC);
CREATE INDEX prescriptions_patient_idx ON public.prescriptions(patient_id, issued_at DESC);
