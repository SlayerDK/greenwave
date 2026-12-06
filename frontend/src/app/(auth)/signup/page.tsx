import { AuthForm } from "@/app/(auth)/_components/auth-form";

export default function SignupPage() {
  return <AuthForm mode="signup" redirectTo="/map" />;
}
