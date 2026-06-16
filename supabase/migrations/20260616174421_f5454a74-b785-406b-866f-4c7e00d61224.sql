
-- =========================================================
-- DEPARTMENTS
-- =========================================================
CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  head_doctor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.departments TO authenticated;
GRANT ALL ON public.departments TO service_role;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff view departments" ON public.departments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage departments" ON public.departments FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'))
WITH CHECK (public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE TRIGGER touch_departments BEFORE UPDATE ON public.departments
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- =========================================================
-- BEDS
-- =========================================================
CREATE TABLE public.beds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ward text NOT NULL,
  bed_number text NOT NULL,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available','occupied','maintenance','reserved')),
  patient_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  admitted_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ward, bed_number)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.beds TO authenticated;
GRANT ALL ON public.beds TO service_role;
ALTER TABLE public.beds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff view beds" ON public.beds FOR SELECT TO authenticated USING (
  public.has_role(auth.uid(),'nurse') OR public.has_role(auth.uid(),'doctor')
  OR public.has_role(auth.uid(),'receptionist') OR public.has_role(auth.uid(),'hospital_admin')
  OR public.has_role(auth.uid(),'super_admin') OR patient_id = auth.uid()
);
CREATE POLICY "Staff manage beds" ON public.beds FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'nurse') OR public.has_role(auth.uid(),'receptionist') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'))
WITH CHECK (public.has_role(auth.uid(),'nurse') OR public.has_role(auth.uid(),'receptionist') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE TRIGGER touch_beds BEFORE UPDATE ON public.beds
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- =========================================================
-- MEDICATIONS (pharmacy inventory)
-- =========================================================
CREATE TABLE public.medications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sku text UNIQUE,
  form text,
  strength text,
  stock integer NOT NULL DEFAULT 0,
  unit_price numeric(10,2) NOT NULL DEFAULT 0,
  reorder_level integer NOT NULL DEFAULT 10,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medications TO authenticated;
GRANT ALL ON public.medications TO service_role;
ALTER TABLE public.medications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinical staff view medications" ON public.medications FOR SELECT TO authenticated USING (
  public.has_role(auth.uid(),'pharmacist') OR public.has_role(auth.uid(),'doctor')
  OR public.has_role(auth.uid(),'nurse') OR public.has_role(auth.uid(),'hospital_admin')
  OR public.has_role(auth.uid(),'super_admin')
);
CREATE POLICY "Pharmacists manage medications" ON public.medications FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'pharmacist') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'))
WITH CHECK (public.has_role(auth.uid(),'pharmacist') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE TRIGGER touch_medications BEFORE UPDATE ON public.medications
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- =========================================================
-- LAB TESTS (catalog) + LAB ORDERS
-- =========================================================
CREATE TABLE public.lab_tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE,
  name text NOT NULL,
  category text,
  price numeric(10,2) NOT NULL DEFAULT 0,
  sample_type text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lab_tests TO authenticated;
GRANT ALL ON public.lab_tests TO service_role;
ALTER TABLE public.lab_tests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View lab tests" ON public.lab_tests FOR SELECT TO authenticated USING (true);
CREATE POLICY "Lab manages tests" ON public.lab_tests FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'lab_tech') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'))
WITH CHECK (public.has_role(auth.uid(),'lab_tech') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE TRIGGER touch_lab_tests BEFORE UPDATE ON public.lab_tests
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.lab_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  test_id uuid NOT NULL REFERENCES public.lab_tests(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','collected','in_progress','completed','cancelled')),
  priority text NOT NULL DEFAULT 'routine' CHECK (priority IN ('routine','urgent','stat')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  result text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lab_orders TO authenticated;
GRANT ALL ON public.lab_orders TO service_role;
ALTER TABLE public.lab_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View related lab orders" ON public.lab_orders FOR SELECT TO authenticated USING (
  patient_id = auth.uid() OR doctor_id = auth.uid()
  OR public.has_role(auth.uid(),'lab_tech') OR public.has_role(auth.uid(),'nurse')
  OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin')
);
CREATE POLICY "Doctors create lab orders" ON public.lab_orders FOR INSERT TO authenticated
WITH CHECK (doctor_id = auth.uid() AND public.has_role(auth.uid(),'doctor'));
CREATE POLICY "Lab/Doctor update lab orders" ON public.lab_orders FOR UPDATE TO authenticated
USING (doctor_id = auth.uid() OR public.has_role(auth.uid(),'lab_tech') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "Admins delete lab orders" ON public.lab_orders FOR DELETE TO authenticated
USING (public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE TRIGGER touch_lab_orders BEFORE UPDATE ON public.lab_orders
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- =========================================================
-- BILLING: INVOICES + ITEMS + PAYMENTS
-- =========================================================
CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  total numeric(12,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','partially_paid','paid','cancelled')),
  due_date date,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoices TO authenticated;
GRANT ALL ON public.invoices TO service_role;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View related invoices" ON public.invoices FOR SELECT TO authenticated USING (
  patient_id = auth.uid()
  OR public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'receptionist')
  OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin')
);
CREATE POLICY "Billing staff manage invoices" ON public.invoices FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'receptionist') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'))
WITH CHECK (public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'receptionist') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE TRIGGER touch_invoices BEFORE UPDATE ON public.invoices
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  description text NOT NULL,
  quantity numeric(10,2) NOT NULL DEFAULT 1,
  unit_price numeric(10,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoice_items TO authenticated;
GRANT ALL ON public.invoice_items TO service_role;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Items inherit invoice access" ON public.invoice_items FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = invoice_items.invoice_id
    AND (i.patient_id = auth.uid()
      OR public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'receptionist')
      OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin')))
);
CREATE POLICY "Billing manage items" ON public.invoice_items FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'receptionist') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'))
WITH CHECK (public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'receptionist') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL,
  method text NOT NULL DEFAULT 'cash' CHECK (method IN ('cash','card','insurance','bank_transfer','other')),
  reference text,
  paid_at timestamptz NOT NULL DEFAULT now(),
  received_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View related payments" ON public.payments FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = payments.invoice_id
    AND (i.patient_id = auth.uid()
      OR public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'receptionist')
      OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin')))
);
CREATE POLICY "Billing manage payments" ON public.payments FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'receptionist') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'))
WITH CHECK (public.has_role(auth.uid(),'accountant') OR public.has_role(auth.uid(),'receptionist') OR public.has_role(auth.uid(),'hospital_admin') OR public.has_role(auth.uid(),'super_admin'));

-- =========================================================
-- MESSAGES
-- =========================================================
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject text,
  body text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View own messages" ON public.messages FOR SELECT TO authenticated USING (
  sender_id = auth.uid() OR recipient_id = auth.uid()
);
CREATE POLICY "Send messages" ON public.messages FOR INSERT TO authenticated
WITH CHECK (sender_id = auth.uid());
CREATE POLICY "Recipient marks read" ON public.messages FOR UPDATE TO authenticated
USING (recipient_id = auth.uid()) WITH CHECK (recipient_id = auth.uid());
CREATE POLICY "Sender deletes own" ON public.messages FOR DELETE TO authenticated USING (sender_id = auth.uid());

-- =========================================================
-- SEED CATALOGS (idempotent)
-- =========================================================
INSERT INTO public.departments (name, description) VALUES
  ('Cardiology','Heart and vascular care'),
  ('Pediatrics','Child healthcare'),
  ('Emergency','Emergency medicine and trauma'),
  ('General Medicine','Primary care and internal medicine'),
  ('Radiology','Imaging and diagnostics')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.medications (name, sku, form, strength, stock, unit_price, reorder_level) VALUES
  ('Paracetamol','MED-PARA-500','Tablet','500 mg',500,0.15,50),
  ('Amoxicillin','MED-AMOX-250','Capsule','250 mg',300,0.45,40),
  ('Ibuprofen','MED-IBU-400','Tablet','400 mg',400,0.25,50),
  ('Metformin','MED-MET-500','Tablet','500 mg',250,0.30,30),
  ('Lisinopril','MED-LIS-10','Tablet','10 mg',180,0.55,30),
  ('Atorvastatin','MED-ATO-20','Tablet','20 mg',150,0.75,25)
ON CONFLICT (sku) DO NOTHING;

INSERT INTO public.lab_tests (code, name, category, price, sample_type) VALUES
  ('CBC','Complete Blood Count','Hematology',25.00,'Blood'),
  ('BMP','Basic Metabolic Panel','Chemistry',35.00,'Blood'),
  ('LIPID','Lipid Panel','Chemistry',40.00,'Blood'),
  ('UA','Urinalysis','General',15.00,'Urine'),
  ('TSH','Thyroid Stimulating Hormone','Endocrinology',30.00,'Blood'),
  ('HBA1C','Hemoglobin A1C','Diabetes',28.00,'Blood')
ON CONFLICT (code) DO NOTHING;
