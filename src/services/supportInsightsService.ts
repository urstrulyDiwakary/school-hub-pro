// Forwards marks to the school's own AI service through a protected server function.

export interface MarksInput {
  studentId: string;
  studentName: string;
  rollNo: string;
  attendance?: number;
  subjects: { subject: string; marks: number; maxMarks: number }[];
}

export interface AnalyzeRequest {
  examName: string;
  className: string;
  passingPercent: number;
  students: MarksInput[];
}

export type RiskLevel = "high" | "medium" | "low";

export interface StudentFlag {
  studentId: string;
  studentName: string;
  rollNo: string;
  risk: RiskLevel;
  percentage: number;
  weakSubjects: string[];
  reasons: string[];
  suggestion: string;
}

export interface ClassIntervention {
  title: string;
  focus: string;
  detail: string;
  priority: RiskLevel;
}

export interface AnalyzeResponse {
  source: "ai";
  summary: string;
  flagged: StudentFlag[];
  interventions: ClassIntervention[];
}

import { supabase } from "@/integrations/supabase/client";

export const supportInsightsService = {
  async isAiConnected(): Promise<boolean> {
    try {
      const { data, error } = await supabase.functions.invoke("support-insights", { method: "GET" });
      return !error && data?.configured === true;
    } catch {
      return false;
    }
  },

  async analyze(req: AnalyzeRequest): Promise<AnalyzeResponse> {
    const { data, error } = await supabase.functions.invoke("support-insights", { body: req });
    if (error) throw new Error(error.message || "Your AI service could not complete the analysis.");
    if (!data || typeof data.summary !== "string" || !Array.isArray(data.flagged) || !Array.isArray(data.interventions)) {
      throw new Error("Your AI service returned an unexpected result. No estimate was substituted.");
    }
    return { ...data, source: "ai" } as AnalyzeResponse;
  },
};
