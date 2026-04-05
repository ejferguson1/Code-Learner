import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useListProperties, 
  useListAmenities,
  useSubmitInventory,
  getListInventoryLogsQueryKey,
  useGetLatestInventory,
  getGetLatestInventoryQueryKey
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ClipboardCheck, Minus, Plus, Loader2, CheckCircle2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function CleanerDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>("");
  const [cleanerName, setCleanerName] = useState("");
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);

  const { data: properties, isLoading: propertiesLoading } = useListProperties();
  const { data: amenities, isLoading: amenitiesLoading } = useListAmenities();
  
  const { data: latestInventory, isLoading: inventoryLoading } = useGetLatestInventory(
    Number(selectedPropertyId),
    { 
      query: { 
        enabled: !!selectedPropertyId,
        queryKey: getGetLatestInventoryQueryKey(Number(selectedPropertyId))
      } 
    }
  );

  const submitInventory = useSubmitInventory();

  // Pre-fill quantities from latest inventory if available
  // Only do this when selecting a new property
  const handlePropertyChange = (val: string) => {
    setSelectedPropertyId(val);
    setIsSubmitted(false);
    // Reset quantities, let the query populate it if there is data
    setQuantities({});
  };

  const handleIncrement = (amenityId: number) => {
    setQuantities(prev => ({
      ...prev,
      [amenityId]: (prev[amenityId] || 0) + 1
    }));
  };

  const handleDecrement = (amenityId: number) => {
    setQuantities(prev => ({
      ...prev,
      [amenityId]: Math.max(0, (prev[amenityId] || 0) - 1)
    }));
  };

  const handleQuantityChange = (amenityId: number, value: string) => {
    const parsed = parseInt(value, 10);
    if (!isNaN(parsed) && parsed >= 0) {
      setQuantities(prev => ({
        ...prev,
        [amenityId]: parsed
      }));
    } else if (value === "") {
      setQuantities(prev => ({
        ...prev,
        [amenityId]: 0
      }));
    }
  };

  const handleSubmit = () => {
    if (!selectedPropertyId) {
      toast({ title: "Select a property", description: "Please select a property first.", variant: "destructive" });
      return;
    }
    if (!cleanerName) {
      toast({ title: "Name required", description: "Please enter your name.", variant: "destructive" });
      return;
    }

    const items = Object.entries(quantities).map(([amenityId, quantity]) => ({
      amenityId: Number(amenityId),
      quantity
    }));

    if (items.length === 0) {
      toast({ title: "No items", description: "Please log at least one item.", variant: "destructive" });
      return;
    }

    submitInventory.mutate({
      data: {
        propertyId: Number(selectedPropertyId),
        cleanerName,
        items
      }
    }, {
      onSuccess: () => {
        setIsSubmitted(true);
        toast({ title: "Inventory submitted successfully" });
        queryClient.invalidateQueries({ queryKey: getListInventoryLogsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetLatestInventoryQueryKey(Number(selectedPropertyId)) });
      },
      onError: (err) => {
        toast({ title: "Failed to submit", description: String(err), variant: "destructive" });
      }
    });
  };

  if (propertiesLoading || amenitiesLoading) {
    return (
      <div className="space-y-4 max-w-2xl mx-auto w-full">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isSubmitted) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center max-w-md mx-auto">
        <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center mb-6">
          <CheckCircle2 className="h-10 w-10 text-primary" />
        </div>
        <h2 className="text-2xl font-bold mb-2">All set!</h2>
        <p className="text-muted-foreground mb-8">
          Inventory check has been submitted successfully. The property manager has been notified of any low stock items.
        </p>
        <Button onClick={() => {
          setIsSubmitted(false);
          setSelectedPropertyId("");
          setQuantities({});
        }} className="w-full">
          Start Another Check
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto w-full space-y-6 pb-20">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Inventory Check</h1>
        <p className="text-muted-foreground">Log current amenity stock levels during your clean.</p>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="property">Property</Label>
            <Select value={selectedPropertyId} onValueChange={handlePropertyChange}>
              <SelectTrigger id="property" className="h-12 text-lg">
                <SelectValue placeholder="Select a property..." />
              </SelectTrigger>
              <SelectContent>
                {properties?.map(p => (
                  <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="cleanerName">Your Name</Label>
            <Input 
              id="cleanerName" 
              placeholder="e.g. Maria G." 
              value={cleanerName}
              onChange={(e) => setCleanerName(e.target.value)}
              className="h-12 text-lg"
            />
          </div>
        </CardContent>
      </Card>

      {selectedPropertyId && (
        <Card>
          <CardHeader>
            <CardTitle>Amenities</CardTitle>
            <CardDescription>Enter the current quantity for each item.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {inventoryLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-6 divide-y">
                {amenities?.map((amenity, i) => {
                  const currentQty = quantities[amenity.id] ?? 
                    (latestInventory?.items.find(item => item.amenityId === amenity.id)?.quantity || 0);
                  
                  // Make sure the state has it if it was loaded from latest inventory but not yet in state
                  if (quantities[amenity.id] === undefined && currentQty > 0) {
                    // Slight anti-pattern to set state in render, but safe since we're just defaulting
                    // A proper useEffect would be better but this is simpler for immediate display
                    setTimeout(() => {
                      setQuantities(prev => ({ ...prev, [amenity.id]: currentQty }));
                    }, 0);
                  }

                  return (
                    <div key={amenity.id} className={`flex items-center justify-between pt-${i === 0 ? '0' : '6'}`}>
                      <div>
                        <p className="font-medium text-lg">{amenity.name}</p>
                        <p className="text-sm text-muted-foreground">{amenity.category} &middot; {amenity.unit}</p>
                      </div>
                      
                      <div className="flex items-center gap-3">
                        <Button 
                          variant="outline" 
                          size="icon" 
                          className="h-12 w-12 rounded-full"
                          onClick={() => handleDecrement(amenity.id)}
                        >
                          <Minus className="h-5 w-5" />
                        </Button>
                        
                        <Input 
                          type="number"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={currentQty}
                          onChange={(e) => handleQuantityChange(amenity.id, e.target.value)}
                          className="w-16 h-12 text-center text-lg font-bold"
                        />
                        
                        <Button 
                          variant="outline" 
                          size="icon" 
                          className="h-12 w-12 rounded-full"
                          onClick={() => handleIncrement(amenity.id)}
                        >
                          <Plus className="h-5 w-5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {selectedPropertyId && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t shadow-lg md:relative md:p-0 md:bg-transparent md:border-t-0 md:shadow-none z-10">
          <Button 
            className="w-full h-14 text-lg" 
            onClick={handleSubmit}
            disabled={submitInventory.isPending}
          >
            {submitInventory.isPending && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
            <ClipboardCheck className="mr-2 h-5 w-5" />
            Submit Inventory
          </Button>
        </div>
      )}
    </div>
  );
}
