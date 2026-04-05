import { useState } from "react";
import { useListInventoryLogs } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { useListProperties } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";

export default function InventoryHistory() {
  const [propertyIdFilter, setPropertyIdFilter] = useState<string>("all");
  
  const { data: properties, isLoading: propsLoading } = useListProperties();
  
  const queryParams = propertyIdFilter !== "all" ? { propertyId: Number(propertyIdFilter) } : {};
  const { data: logs, isLoading: logsLoading } = useListInventoryLogs(queryParams);

  if (propsLoading || logsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-[600px] w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/manager">
          <Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Inventory Logs</h1>
          <p className="text-muted-foreground">History of stock checks by cleaners.</p>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div />

        <div className="w-full sm:w-64">
          <Select value={propertyIdFilter} onValueChange={setPropertyIdFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by property" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Properties</SelectItem>
              {properties?.map(p => (
                <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-6">
        {logs?.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <p>No inventory logs found.</p>
            </CardContent>
          </Card>
        ) : (
          logs?.map((log) => {
            const lowStockItems = log.items.filter(i => i.belowThreshold);
            return (
              <Card key={log.id}>
                <CardHeader className="pb-3 border-b">
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-lg">{log.propertyName}</CardTitle>
                      <CardDescription className="mt-1">
                        Checked by <span className="font-medium text-foreground">{log.cleanerName}</span> on {format(new Date(log.submittedAt), 'PPp')}
                      </CardDescription>
                    </div>
                    {lowStockItems.length > 0 ? (
                      <Badge variant="destructive">{lowStockItems.length} Low Stock</Badge>
                    ) : (
                      <Badge className="bg-green-600 hover:bg-green-700">All Good</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {log.items.map(item => (
                      <div key={item.amenityId} className={`p-3 rounded-md border ${item.belowThreshold ? 'bg-destructive/5 border-destructive/20' : 'bg-muted/30'}`}>
                        <p className="text-sm font-medium">{item.amenityName}</p>
                        <div className="flex items-end justify-between mt-1">
                          <span className={`text-lg font-bold ${item.belowThreshold ? 'text-destructive' : ''}`}>
                            {item.quantity}
                          </span>
                          <span className="text-xs text-muted-foreground mb-1">{item.unit}</span>
                        </div>
                        {item.belowThreshold && (
                          <p className="text-[10px] text-destructive mt-1">Min: {item.threshold}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}
      </div>
    </div>
  );
}
