CREATE OR REPLACE FUNCTION public.can_access_thread(_user_id uuid, _thread_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.message_threads t
    WHERE t.id = _thread_id
      AND (
        t.parent_id = _user_id
        OR (t.student_id IS NOT NULL AND public.has_role(_user_id, 'student'::public.app_role) AND public.is_parent_of(_user_id, t.student_id))
        OR public.can_handle_thread(_user_id, t.recipient)
      )
  )
$function$;

DROP POLICY IF EXISTS "parent own threads" ON public.message_threads;
DROP POLICY IF EXISTS "thread participants read" ON public.message_threads;
CREATE POLICY "thread participants read" ON public.message_threads
  FOR SELECT TO authenticated
  USING (
    parent_id = auth.uid()
    OR public.can_handle_thread(auth.uid(), recipient)
    OR (student_id IS NOT NULL AND public.has_role(auth.uid(), 'student'::public.app_role) AND public.is_parent_of(auth.uid(), student_id))
  );

DROP POLICY IF EXISTS "thread participants write" ON public.thread_messages;
DROP POLICY IF EXISTS "parent and staff write thread messages" ON public.thread_messages;
CREATE POLICY "parent and staff write thread messages" ON public.thread_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND (public.has_role(auth.uid(), 'parent'::public.app_role) OR public.is_staff(auth.uid()))
    AND public.can_access_thread(auth.uid(), thread_id)
  );