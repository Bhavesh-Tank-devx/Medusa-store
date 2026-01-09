import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Container, Heading, Text, Button, StatusBadge, Badge } from "@medusajs/ui"
import { useState, useEffect } from "react"

const ProductSyncWidget = () => {
    const [stats, setStats] = useState<any>(null)
    const [loading, setLoading] = useState(false)

    const fetchStats = async () => {
        try {
            const res = await fetch("/admin/sync-status")
            const data = await res.json()
            setStats(data)
        } catch (e) {
            console.error("Failed to fetch stats", e)
        }
    }

    const triggerSync = async () => {
        setLoading(true)
        try {
            await fetch("/admin/sync-status", { method: "POST" })
            // Poll for updates a few times
            setTimeout(fetchStats, 1000)
            setTimeout(fetchStats, 5000)
        } catch (e) {
            console.error("Sync trigger failed", e)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchStats()
        const interval = setInterval(fetchStats, 5000) // Poll every 5s
        return () => clearInterval(interval)
    }, [])

    if (!stats) return <Container className="p-4"><Text>Loading sync stats...</Text></Container>

    const status = stats?.status || 'idle'
    const statusColor = status === 'running' ? 'blue' : status === 'error' ? 'red' : 'green'

    return (
        <Container className="divide-y p-0">
            <div className="flex items-center justify-between px-6 py-4">
                <Heading level="h2">DummyJSON Product Sync</Heading>
                <div className="flex items-center gap-x-2">
                    <StatusBadge color={statusColor}>
                        {status.toUpperCase()}
                    </StatusBadge>
                    <Button variant="secondary" size="small" onClick={triggerSync} disabled={loading || status === 'running'}>
                        {status === 'running' ? 'Syncing...' : 'Sync Now'}
                    </Button>
                </div>
            </div>
            <div className="grid grid-cols-2 gap-4 px-6 py-4">
                <div>
                    <Text size="small" className="text-ui-fg-subtle">Last Run</Text>
                    <Text>{stats.last_run ? new Date(stats.last_run).toLocaleString() : "Never"}</Text>
                </div>
                <div>
                    <Text size="small" className="text-ui-fg-subtle">Products Synced</Text>
                    <div className="flex gap-2">
                        <Badge color="green">Created: {stats.created}</Badge>
                        <Badge color="blue">Updated: {stats.updated}</Badge>
                    </div>
                </div>
                {stats.progress !== undefined && status === 'running' && (
                    <div className="col-span-2">
                        <Text size="small" className="text-ui-fg-subtle">Progress</Text>
                        <div className="mt-2">
                            <div className="flex items-center gap-2">
                                <div className="flex-1 h-2 bg-ui-bg-subtle rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-ui-fg-interactive transition-all duration-300"
                                        style={{ width: `${stats.progress}%` }}
                                    />
                                </div>
                                <Text size="small" className="font-medium">{stats.progress}%</Text>
                            </div>
                        </div>
                    </div>
                )}
                {stats.error && (
                    <div className="col-span-2">
                        <Text size="small" className="text-ui-fg-error">Error</Text>
                        <Text className="text-ui-fg-error">{stats.error}</Text>
                    </div>
                )}
            </div>
        </Container>
    )
}

export const config = defineWidgetConfig({
    zone: "product.list.before",
})

export default ProductSyncWidget
