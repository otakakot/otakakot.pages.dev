import { apiClient } from './client'
import type {
  MeResponse,
  SigninRequest,
  SigninResponse,
  SignupRequest,
  SignupResponse,
  StartSignupRequest,
  StartSignupResponse,
} from './types'

export async function me(): Promise<MeResponse> {
  return apiClient<MeResponse>('/me', {
    method: 'GET',
  })
}

export async function signin(
  credentials: SigninRequest,
): Promise<SigninResponse> {
  return apiClient<SigninResponse>('/signin', {
    method: 'POST',
    body: credentials,
  })
}

export async function signout(): Promise<void> {
  return apiClient<void>('/signout', {
    method: 'POST',
  })
}

export async function startSignup(
  request: StartSignupRequest,
): Promise<StartSignupResponse> {
  return apiClient<StartSignupResponse>('/email', {
    method: 'POST',
    body: request,
  })
}

export async function signup(request: SignupRequest): Promise<SignupResponse> {
  return apiClient<SignupResponse>('/signup', {
    method: 'POST',
    body: request,
  })
}
