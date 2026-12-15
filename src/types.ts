export type AuthUser = {
  id: string;
  email: string;
  display_name: string;
  phone: string;
  payment_means: string[];
};

export type AuthResponse = {
  user?: AuthUser;
  error?: string;
};