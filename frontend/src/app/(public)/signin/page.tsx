'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Mail, X, Lock, Eye, EyeOff } from 'lucide-react'

interface SignInProps {
  isOpen: boolean
  onClose: () => void
}

export default function SignIn({ isOpen, onClose }: SignInProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [authMode, setAuthMode] = useState('signin') // 'signin', 'signup', 'verify'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [verificationCode, setVerificationCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [authError, setAuthError] = useState('')
  
  const router = useRouter()

  const handleClose = () => {
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setVerificationCode('')
    setAuthError('')
    setShowPassword(false)
    setShowConfirmPassword(false)
    setAuthMode('signin')
    onClose()
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setAuthError('')
    
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      
      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          setAuthError('Invalid email or password. Please try again.')
        } else if (error.message.includes('Email not confirmed')) {
          setAuthError('Please verify your email address first.')
        } else {
          setAuthError(error.message)
        }
      } else {
        // Successful sign in - close modal and navigate to dashboard
        handleClose()
        router.push('/dashboard')
      }
    } catch (error) {
      console.error('Sign in error:', error)
      setAuthError('Something went wrong. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setAuthError('')
    
    // Validation
    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters long.')
      setIsLoading(false)
      return
    }
    
    if (password !== confirmPassword) {
      setAuthError('Passwords do not match.')
      setIsLoading(false)
      return
    }
    
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      })
      
      if (error) {
        if (error.message.includes('already registered')) {
          setAuthError('An account with this email already exists. Please sign in instead.')
        } else {
          setAuthError(error.message)
        }
      } else {
        // Successfully created account, now need to verify
        setAuthMode('verify')
        setAuthError('')
      }
    } catch (error) {
      console.error('Sign up error:', error)
      setAuthError('Something went wrong. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setAuthError('')
    
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: verificationCode,
        type: 'signup'
      })
      
      if (error) {
        if (error.message.includes('expired')) {
          setAuthError('Verification code has expired. Please request a new one.')
        } else if (error.message.includes('invalid')) {
          setAuthError('Invalid verification code. Please check and try again.')
        } else {
          setAuthError(error.message)
        }
      } else {
        // Successfully verified - close modal and navigate to dashboard
        handleClose()
        router.push('/dashboard')
      }
    } catch (error) {
      console.error('Verification error:', error)
      setAuthError('Something went wrong. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleResendVerification = async () => {
    setIsLoading(true)
    setAuthError('')
    
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email
      })
      
      if (error) {
        setAuthError(error.message)
      } else {
        setAuthError('') // Clear any previous errors
        // You might want to show a success message here
        alert('New verification code sent to your email!')
      }
    } catch (error) {
      console.error('Resend error:', error)
      setAuthError('Failed to resend verification code.')
    } finally {
      setIsLoading(false)
    }
  }

  const renderAuthForm = () => {
    if (authMode === 'verify') {
      return (
        <form onSubmit={handleVerifyEmail} className="space-y-4">
          <div className="text-center mb-6">
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Mail className="h-6 w-6 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Verify Your Email</h2>
            <p className="text-slate-600">We sent a verification code to <strong>{email}</strong></p>
          </div>
          
          {authError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
              <p className="text-red-600 text-sm">{authError}</p>
            </div>
          )}
          
          <div>
            <Input
              type="text"
              placeholder="Enter 6-digit verification code"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value)}
              maxLength={6}
              required
              className="w-full text-center text-2xl tracking-widest"
              disabled={isLoading}
            />
          </div>
          
          <Button 
            type="submit" 
            className="w-full bg-blue-600 hover:bg-blue-700"
            disabled={isLoading || verificationCode.length !== 6}
          >
            {isLoading ? "Verifying..." : "Verify Email"}
          </Button>
          
          <div className="text-center">
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={isLoading}
              className="text-blue-600 hover:text-blue-700 text-sm underline"
            >
              Didn't receive the code? Resend
            </button>
          </div>
        </form>
      )
    }

    return (
      <>
        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Lock className="h-6 w-6 text-blue-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">
            {authMode === 'signin' ? 'Sign In' : 'Create Account'}
          </h2>
          <p className="text-slate-600">
            {authMode === 'signin' 
              ? 'Welcome back! Please sign in to your account.' 
              : 'Get started with your free account today.'
            }
          </p>
        </div>
        
        {authError && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
            <p className="text-red-600 text-sm">{authError}</p>
          </div>
        )}
        
        <form onSubmit={authMode === 'signin' ? handleSignIn : handleSignUp} className="space-y-4">
          <div>
            <Input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full"
              disabled={isLoading}
            />
          </div>
          
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full pr-10"
              disabled={isLoading}
              minLength={6}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          
          {authMode === 'signup' && (
            <div className="relative">
              <Input
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Confirm password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="w-full pr-10"
                disabled={isLoading}
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          )}
          
          <Button 
            type="submit" 
            className="w-full bg-blue-600 hover:bg-blue-700"
            disabled={isLoading || !email || !password || (authMode === 'signup' && !confirmPassword)}
          >
            {isLoading 
              ? (authMode === 'signin' ? "Signing in..." : "Creating account...")
              : (authMode === 'signin' ? "Sign In" : "Create Account")
            }
          </Button>
        </form>
        
        <div className="text-center mt-6">
          <button
            type="button"
            onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')}
            className="text-blue-600 hover:text-blue-700 text-sm"
          >
            {authMode === 'signin' 
              ? "Don't have an account? Sign up" 
              : "Already have an account? Sign in"
            }
          </button>
        </div>
        
        {authMode === 'signup' && (
          <p className="text-xs text-slate-500 text-center mt-4">
            By creating an account, you agree to our Terms of Service and Privacy Policy.
          </p>
        )}
      </>
    )
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-white flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-md p-6 relative max-h-[90vh] overflow-y-auto bg-white shadow-xl border border-gray-200">
        <button
          onClick={handleClose}
          disabled={isLoading}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
        
        {renderAuthForm()}
      </Card>
    </div>
  )
}