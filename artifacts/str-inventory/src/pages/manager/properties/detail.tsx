import { useState } from "react";
import { useParams, Link } from "wouter";
import { 
  useGetProperty, 
  useGetLatestInventory, 
  useListThresholds, 
  useUpsertThreshold,
  getListThresholdsQueryKey,
  useGetLowStockAlerts,
  useListAmenities
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertTriangle, ArrowLeft, Loader2, Save, ShoppingCart } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";

export default function PropertyDetail() {
  const { id } = useParams();
  const propertyId = Number(id);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: property, isLoading: propLoading } = useGetProperty(propertyId, { 
    query: { enabled: !!propertyId } 
  });
  
  const { data: latestInventory, isLoading: invLoading } = useGetLatestInventory(propertyId, {
    query: { enabled: !!propertyId }
  });
  
  const { data: thresholds, isLoading: threshLoading } = useListThresholds({ propertyId }, {
    query: { enabled: !!propertyId }
  });

  const { data: amenities, isLoading: amenitiesLoading } = useListAmenities();

  const upsertThreshold = useUpsertThreshold();

  const [editingThreshold, setEditingThreshold] = useState<number | null>(null);
  const [thresholdValue, setThresholdValue] = useState("");

  if (propLoading || invLoading || threshLoading || amenitiesLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!property) {
    return <div className="text-center py-12">Property not found.</div>;
  }

  const handleSaveThreshold = (amenityId: number) => {
    const minQuantity = parseInt(thresholdValue, 10);
    if (isNaN(minQuantity) || minQuantity < 0) {
      toast({ title: "Invalid quantity", variant: "destructive" });
      return;
    }

    upsertThreshold.mutate({
      data: {
        propertyId,
        amenityId,
        minQuantity
      }
    }, {
      onSuccess: () => {
        toast({ title: "Threshold updated" });
        setEditingThreshold(null);
        queryClient.invalidateQueries({ queryKey: getListThresholdsQueryKey() });
      },
      onError: (err) => {
        toast({ title: "Failed to update", description: String(err), variant: "destructive" });
      }
    });
  };

  // Combine inventory and thresholds for a unified view
  const inventoryMap = new Map(latestInventory?.items.map(i => [i.amenityId, i]));
  const thresholdMap = new Map(thresholds?.map(t => [t.amenityId, t]));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/manager/properties">
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{property.name}</h1>
          <p className="text-muted-foreground">{property.address}</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Property Info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Manager</span>
              <span className="font-medium">{property.managerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Email</span>
              <span className="font-medium">{property.managerEmail}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Added</span>
              <span className="font-medium">{format(new Date(property.createdAt), 'PP')}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Inventory Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {latestInventory?.lastChecked ? (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Last Checked</span>
                  <span className="font-medium">{format(new Date(latestInventory.lastChecked), 'PPp')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Checked By</span>
                  <span className="font-medium">{latestInventory.cleanerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status</span>
                  <span>
                    {latestInventory.items.some(i => i.belowThreshold) ? (
                      <Badge variant="destructive" className="flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Action Required
                      </Badge>
                    ) : (
                      <Badge className="bg-green-600 hover:bg-green-700">Fully Stocked</Badge>
                    )}
                  </span>
                </div>
              </>
            ) : (
              <p className="text-muted-foreground italic">No inventory checks logged yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Amenity Stock & Thresholds</CardTitle>
          <CardDescription>Current levels and minimum required amounts before alerts trigger.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Amenity</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Current Qty</TableHead>
                <TableHead className="text-right">Min Threshold</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {amenities?.map(amenity => {
                const invItem = inventoryMap.get(amenity.id);
                const threshItem = thresholdMap.get(amenity.id);
                const currentQty = invItem?.quantity ?? null;
                const minQty = threshItem?.minQuantity ?? 0;
                const isLow = currentQty !== null && currentQty <= minQty;

                return (
                  <TableRow key={amenity.id} className={isLow ? "bg-destructive/5" : ""}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {isLow && <AlertTriangle className="h-4 w-4 text-destructive" />}
                        {amenity.name}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{amenity.category}</TableCell>
                    <TableCell className={`text-right ${isLow ? 'text-destructive font-bold' : ''}`}>
                      {currentQty !== null ? `${currentQty} ${amenity.unit}` : '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      {editingThreshold === amenity.id ? (
                        <div className="flex items-center justify-end gap-2">
                          <Input 
                            type="number" 
                            className="w-20 h-8 text-right" 
                            value={thresholdValue}
                            onChange={e => setThresholdValue(e.target.value)}
                            autoFocus
                          />
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="h-8 w-8 text-primary"
                            onClick={() => handleSaveThreshold(amenity.id)}
                            disabled={upsertThreshold.isPending}
                          >
                            {upsertThreshold.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                          </Button>
                        </div>
                      ) : (
                        <div 
                          className="cursor-pointer hover:bg-muted py-1 px-2 rounded -mr-2 inline-block transition-colors"
                          onClick={() => {
                            setEditingThreshold(amenity.id);
                            setThresholdValue(String(minQty));
                          }}
                        >
                          {minQty} {amenity.unit}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {isLow ? (
                        <Link href={`/marketplace?amenity=${amenity.id}&property=${property.id}`}>
                          <Button size="sm" className="bg-primary hover:bg-primary/90">
                            <ShoppingCart className="mr-2 h-4 w-4" /> Order
                          </Button>
                        </Link>
                      ) : (
                        <span className="text-muted-foreground text-sm">-</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
