"use client"

import { AppShell } from "@/components/app-shell"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"

export default function SettingsPage() {
  return (
    <AppShell>
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold">Settings</h1>
          <p className="text-muted-foreground">Configure integrations and preferences.</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="text-base">Supabase (optional)</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <div className="grid gap-2">
                <Label htmlFor="sb-url">Supabase URL</Label>
                <Input id="sb-url" placeholder="https://xyz.supabase.co" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="sb-key">Supabase Key</Label>
                <Input id="sb-key" placeholder="SUPABASE_KEY" />
              </div>
              <Button>Save</Button>
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="text-base">Theme</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <div>
                <div className="font-medium">Light / Dark</div>
                <div className="text-sm text-muted-foreground">Toggle appearance</div>
              </div>
              <ThemeToggle />
            </CardContent>
          </Card>

          <Card className="rounded-2xl lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">About</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              InsightHub v0.1 — Modern data ingestion and analytics UI scaffold.
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  )
}
