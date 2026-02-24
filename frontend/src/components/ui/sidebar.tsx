'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { User, ChevronLeft, ChevronRight, BarChart3, Home, Plus, History } from 'lucide-react'
import { cn } from '@/lib/utils'

const navigation = [
  { name: 'Home', href: '/dashboard', icon: Home },
  { name: 'New Comparison', href: '/new-comparison', icon: Plus },
  { name: 'Previous Results', href: '/results', icon: History },
  { name: 'Account', href: '/account', icon: User },
]

export default function Sidebar({ email }: { email: string }) {
  const router = useRouter()
  const [isCollapsed, setIsCollapsed] = useState(false)

  const handleNavigation = (href: string) => {
    router.push(href)
  }

  return (
    <div
      className={cn(
        'bg-white border-r border-gray-200 flex flex-col transition-all duration-300',
        isCollapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Header */}
      <div className="p-4 border-b border-gray-200 flex items-center justify-between">
        {!isCollapsed && (
          <div className="flex items-center space-x-2">
            <BarChart3 className="h-6 w-6 text-blue-600" />
            <span className="font-semibold text-gray-900">ModelBench</span>
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-1.5 hover:bg-gray-100"
        >
          {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-2 space-y-1">
        {navigation.map((item) => {
          const Icon = item.icon
          return (
            <Button
              key={item.name}
              variant="ghost"
              className={cn(
                'w-full justify-start',
                isCollapsed ? 'px-2' : 'px-3'
              )}
              onClick={() => handleNavigation(item.href)}
            >
              <Icon className="h-4 w-4" />
              {!isCollapsed && <span className="ml-2">{item.name}</span>}
            </Button>
          )
        })}
      </nav>

      {/* User */}
      <div className="p-2 border-t border-gray-200">
        <div
          className={cn(
            'flex items-center space-x-2 p-2 rounded-lg bg-gray-50',
            isCollapsed && 'justify-center'
          )}
        >
          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
            <User className="h-4 w-4 text-blue-600" />
          </div>
          {!isCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{email}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
