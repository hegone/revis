import { z } from "zod";

export const loginFormSchema = z.object({
  email: z.string().email("올바른 이메일 주소를 입력해주세요."),
  password: z.string().min(1, "비밀번호를 입력해주세요."),
});

export const signupFormSchema = z.object({
  penName: z
    .string()
    .min(1, "필명을 입력해주세요.")
    .max(30, "필명은 30자 이내로 입력해주세요."),
  email: z.string().email("올바른 이메일 주소를 입력해주세요."),
  password: z.string().min(8, "비밀번호는 8자 이상이어야 합니다."),
  agreedToTerms: z.literal(true, {
    message: "이용약관에 동의해주세요.",
  }),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("올바른 이메일 주소를 입력해주세요."),
});

export type LoginFormData = z.infer<typeof loginFormSchema>;
export type SignupFormData = z.infer<typeof signupFormSchema>;
export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

export type AuthMode = "login" | "signup" | "forgot";

export type AuthActionResult =
  | { success: true }
  | { success: false; error: { code: string; message: string } };

export type SocialProvider = "google" | "kakao";

export type SocialLoginActionResult =
  | { success: true; data: { url: string } }
  | { success: false; error: { code: string; message: string } };
