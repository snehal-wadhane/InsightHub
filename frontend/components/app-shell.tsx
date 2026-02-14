"use client"

import type React from "react"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Database, Upload, BarChart3, FileText, Settings, Code2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { ThemeToggle } from "./theme-toggle"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"

const nav = [
  { href: "/", label: "Dashboard", icon: Database },
  { href: "/ingest", label: "Ingestion", icon: Upload },
  { href: "/analyze", label: "Analysis", icon: BarChart3 },
  { href: "/query", label: "Query & API", icon: Code2 },
  { href: "/reports", label: "Pre-preprocessed Files", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div className="min-h-dvh grid grid-cols-1 md:grid-cols-[240px_1fr]">
      {/* Sidebar */}
      <aside className="hidden md:flex flex-col border-r bg-sidebar text-sidebar-foreground">
        <div className="h-14 flex items-center px-4 border-b">
          <span className="font-semibold tracking-tight">InsightHub</span>
        </div>
        <nav className="flex-1 p-2">
          <ul className="space-y-1">
            {nav.map((item) => {
              const Icon = item.icon
              const active = pathname === item.href
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                      active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-sidebar-accent/60",
                    )}
                    aria-current={active ? "page" : undefined}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    <span className="text-pretty">{item.label}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="p-3 border-t">
          <ThemeToggle />
        </div>
      </aside>

      {/* Main + Header */}
      <div className="flex flex-col">
        <header className="h-14 border-b bg-background/60 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="h-full flex items-center gap-3 px-4">
            <div className="flex-1">
              <Input placeholder="Search datasets, reports, analyses..." className="w-full" aria-label="Search" />
            </div>
            <Avatar>
              <AvatarFallback>IH</AvatarFallback>
            </Avatar>
          </div>
        </header>
        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  )
}
