export interface SigninRequest {
  email: string
  password: string
}

export interface SigninResponse {
  user_id: string
}

export interface StartSignupRequest {
  email: string
}

export interface StartSignupResponse {
  session_id: string
  expires_in: number
}

export interface SignupRequest {
  session_id: string
  code: string
  password: string
}

export interface SignupResponse {
  user_id: string
}

export interface MeResponse {
  user_id: string
}

export interface ApiErrorResponse {
  message?: string
  error?: string
}
