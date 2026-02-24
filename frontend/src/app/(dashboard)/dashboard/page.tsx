'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { 
  Plus, 
  History, 
  LogOut, 
  ChevronRight,
  BarChart3,
  Calendar,
  TrendingUp
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface User {
  email: string
  id: string
}

interface ComparisonResult {
  id: string
  name: string
  date: string
  models: string[]
  status: 'completed' | 'running' | 'failed'
}

// Mock data for previous results
const mockResults: ComparisonResult[] = [
  {
    id: '1',
    name: 'GPT-4 vs Claude Comparison',
    date: '2024-01-15',
    models: ['GPT-4', 'Claude-3'],
    status: 'completed'
  },
  {
    id: '2', 
    name: 'Language Model Benchmark',
    date: '2024-01-12',
    models: ['GPT-3.5', 'Llama-2', 'Claude-3'],
    status: 'completed'
  },
  {
    id: '3',
    name: 'Code Generation Test',
    date: '2024-01-10',
    models: ['Codex', 'GPT-4', 'Claude-3'],
    status: 'completed'
  }
]

export default function DashboardLayout() {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const getUser = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession()
        
        if (error) {
          console.error('Error getting session:', error)
          router.push('/')
          return
        }
        
        if (!session) {
          router.push('/')
          return
        }
        
        setUser({
          email: session.user.email || '',
          id: session.user.id
        })
      } catch (error) {
        console.error('Error:', error)
        router.push('/')
      } finally {
        setIsLoading(false)
      }
    }

    getUser()

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        router.push('/')
      } else if (session) {
        setUser({
          email: session.user.email || '',
          id: session.user.id
        })
      }
    })

    return () => subscription.unsubscribe()
  }, [router])

  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        console.error('Error signing out:', error)
      }
      router.push('/')
    } catch (error) {
      console.error('Error signing out:', error)
    }
  }

  const handleNavigation = (href: string) => {
    router.push(href)
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg text-gray-600">Loading...</div>
      </div>
    )
  }

  if (!user) {
    return null // Will redirect in useEffect
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <BarChart3 className="h-6 w-6 text-blue-600" />
              <span className="font-semibold text-gray-900 text-xl">ModelBench</span>
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
              <p className="text-sm text-gray-600">Welcome back, {user.email}</p>
            </div>
          </div>
          <Button 
            variant="outline" 
            onClick={handleSignOut}
            className="flex items-center space-x-2"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-6">
        <div className="max-w-7xl mx-auto">
          {/* Welcome Section */}
          <div className="mb-8">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <TrendingUp className="h-5 w-5 text-blue-600" />
                  <span>Welcome to ModelBench</span>
                </CardTitle>
                <CardDescription>
                  Compare and benchmark different AI models with ease. Get started by creating a new comparison or reviewing your previous results.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>

          {/* Action Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            {/* Start New Comparison */}
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Plus className="h-5 w-5 text-green-600" />
                  <span>Start a New Comparison</span>
                </CardTitle>
                <CardDescription>
                  Create a new benchmark test to compare multiple AI models across different metrics.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button 
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  onClick={() => handleNavigation('/new-comparison')}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  New Comparison
                </Button>
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="h-5 w-5 text-purple-600" />
                  <span>Quick Stats</span>
                </CardTitle>
                <CardDescription>
                  Overview of your benchmarking activity.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Total Comparisons:</span>
                    <span className="text-sm font-medium">{mockResults.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">This Month:</span>
                    <span className="text-sm font-medium">3</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Models Tested:</span>
                    <span className="text-sm font-medium">6</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Previous Results */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center space-x-2">
                  <History className="h-5 w-5 text-blue-600" />
                  <span>Previous Results</span>
                </CardTitle>
                <CardDescription>
                  Your recent model comparison results.
                </CardDescription>
              </div>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => handleNavigation('/results')}
              >
                View All
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {mockResults.map((result) => (
                  <div 
                    key={result.id} 
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                    onClick={() => handleNavigation(`/results/${result.id}`)}
                  >
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900">{result.name}</h4>
                      <div className="flex items-center space-x-4 mt-1">
                        <div className="flex items-center space-x-1 text-sm text-gray-600">
                          <Calendar className="h-3 w-3" />
                          <span>{new Date(result.date).toLocaleDateString()}</span>
                        </div>
                        <div className="text-sm text-gray-600">
                          Models: {result.models.join(', ')}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={cn(
                        "px-2 py-1 rounded-full text-xs font-medium",
                        result.status === 'completed' && "bg-green-100 text-green-800",
                        result.status === 'running' && "bg-yellow-100 text-yellow-800",
                        result.status === 'failed' && "bg-red-100 text-red-800"
                      )}>
                        {result.status}
                      </span>
                      <ChevronRight className="h-4 w-4 text-gray-400" />
                    </div>
                  </div>
                ))}
                
                {mockResults.length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <History className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p>No previous comparisons yet.</p>
                    <p className="text-sm">Start your first comparison to see results here.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}