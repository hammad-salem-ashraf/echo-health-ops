
DROP POLICY IF EXISTS "Profiles viewable by authenticated" ON public.profiles;

CREATE POLICY "Users view own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

CREATE POLICY "Staff view profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'doctor'::app_role)
  OR public.has_role(auth.uid(), 'nurse'::app_role)
  OR public.has_role(auth.uid(), 'receptionist'::app_role)
  OR public.has_role(auth.uid(), 'pharmacist'::app_role)
  OR public.has_role(auth.uid(), 'lab_tech'::app_role)
  OR public.has_role(auth.uid(), 'accountant'::app_role)
  OR public.has_role(auth.uid(), 'hospital_admin'::app_role)
  OR public.has_role(auth.uid(), 'super_admin'::app_role)
);

DROP POLICY IF EXISTS "View own/treating medical records" ON public.medical_records;

CREATE POLICY "View own/treating medical records"
ON public.medical_records FOR SELECT
TO authenticated
USING (
  patient_id = auth.uid()
  OR doctor_id = auth.uid()
  OR public.has_role(auth.uid(), 'hospital_admin'::app_role)
  OR public.has_role(auth.uid(), 'super_admin'::app_role)
  OR (
    public.has_role(auth.uid(), 'nurse'::app_role)
    AND EXISTS (
      SELECT 1 FROM public.appointments a
      WHERE a.patient_id = medical_records.patient_id
    )
  )
);

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;
