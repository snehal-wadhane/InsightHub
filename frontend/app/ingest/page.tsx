"use client"

import { AppShell } from "@/components/app-shell"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UploadCard } from "@/components/upload-card"

export default function IngestPage() {
  return (
    <AppShell>
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold">Data Ingestion</h1>
          <p className="text-muted-foreground">Upload structured, semi-structured, and unstructured data.</p>
        </header>

        <Tabs defaultValue="Structured" className="space-y-4">
          <TabsList>
            <TabsTrigger value="Structured">Structured</TabsTrigger>
            <TabsTrigger value="Semi-Structured">Semi-Structured</TabsTrigger>
            <TabsTrigger value="Unstructured">Unstructured</TabsTrigger>
          </TabsList>
          <TabsContent value="Structured">
            <UploadCard kind="Structured" />
          </TabsContent>
          <TabsContent value="Semi-Structured">
            <UploadCard kind="Semi-Structured" />
          </TabsContent>
          <TabsContent value="Unstructured">
            <UploadCard kind="Unstructured" />
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  )
}
