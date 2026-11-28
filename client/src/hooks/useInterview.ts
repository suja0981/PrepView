import { useMutation, useQuery } from "@tanstack/react-query";
import { createInterview, getInterviewDetails } from "@/api/interview.api";

export const useCreateInterview = () =>
  useMutation({
    mutationFn: createInterview,
  });

export const useInterviewDetails = (id: string) =>
  useQuery({
    queryKey: ["interview-details", id],
    queryFn: () => getInterviewDetails(id),
    enabled: !!id,
  });
