import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { 
  useListMarketplaceItems, 
  useListProperties,
  useCreateOrder,
  getListOrdersQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ShoppingCart, Plus, Minus, Check, Loader2, PackageSearch } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
}

export default function Marketplace() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const amenityParam = searchParams.get("amenity");
  const propertyParam = searchParams.get("property");

  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(propertyParam || "");
  const [cart, setCart] = useState<Record<number, CartItem>>({});

  const { data: properties, isLoading: propsLoading } = useListProperties();
  const { data: items, isLoading: itemsLoading } = useListMarketplaceItems();
  const createOrder = useCreateOrder();

  // If redirected from low stock alert, pre-populate cart if exact match exists
  useEffect(() => {
    if (amenityParam && items && Object.keys(cart).length === 0) {
      const match = items.find(i => i.amenityId === Number(amenityParam));
      if (match) {
        setCart({
          [match.id]: {
            id: match.id,
            name: match.name,
            price: match.price,
            quantity: 1
          }
        });
      }
    }
  }, [amenityParam, items]);

  const addToCart = (item: any) => {
    setCart(prev => {
      const existing = prev[item.id];
      if (existing) {
        return { ...prev, [item.id]: { ...existing, quantity: existing.quantity + 1 } };
      }
      return { ...prev, [item.id]: { id: item.id, name: item.name, price: item.price, quantity: 1 } };
    });
    toast({ title: "Added to cart", description: `${item.name} added.` });
  };

  const updateQuantity = (id: number, delta: number) => {
    setCart(prev => {
      const existing = prev[id];
      if (!existing) return prev;
      
      const newQty = existing.quantity + delta;
      if (newQty <= 0) {
        const newCart = { ...prev };
        delete newCart[id];
        return newCart;
      }
      return { ...prev, [id]: { ...existing, quantity: newQty } };
    });
  };

  const cartItems = Object.values(cart);
  const cartTotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const handleCheckout = () => {
    if (!selectedPropertyId) {
      toast({ title: "Property Required", description: "Select a property for delivery.", variant: "destructive" });
      return;
    }
    
    if (cartItems.length === 0) {
      return;
    }

    createOrder.mutate({
      data: {
        propertyId: Number(selectedPropertyId),
        items: cartItems.map(item => ({
          marketplaceItemId: item.id,
          quantity: item.quantity
        }))
      }
    }, {
      onSuccess: () => {
        toast({ title: "Order placed successfully!" });
        setCart({});
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
        setTimeout(() => setLocation("/manager/orders"), 1000);
      },
      onError: (err) => {
        toast({ title: "Checkout failed", description: String(err), variant: "destructive" });
      }
    });
  };

  if (propsLoading || itemsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 grid grid-cols-2 gap-4">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <div className="flex items-center gap-3">
        <button
          onClick={() => window.history.back()}
          className="hidden md:inline-flex items-center justify-center h-10 w-10 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors flex-shrink-0"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
        </button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Marketplace</h1>
          <p className="text-sm text-muted-foreground">Order verified supplies for your properties.</p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Products Grid */}
        <div className="flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items?.map(item => (
              <Card key={item.id} className="flex flex-col overflow-hidden border-border/60 hover:border-primary/50 transition-colors">
                <div className="bg-muted h-40 flex items-center justify-center p-6">
                  <PackageSearch className="h-16 w-16 text-muted-foreground/40" />
                </div>
                <CardContent className="p-4 flex-1">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold leading-tight">{item.name}</h3>
                    <span className="font-bold text-primary">${item.price.toFixed(2)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{item.description}</p>
                  <div className="text-xs font-medium text-muted-foreground bg-muted inline-block px-2 py-1 rounded">
                    {item.category} &middot; {item.unit}
                  </div>
                </CardContent>
                <CardFooter className="p-4 pt-0">
                  <Button 
                    className="w-full" 
                    variant={cart[item.id] ? "secondary" : "default"}
                    onClick={() => addToCart(item)}
                    disabled={!item.inStock}
                  >
                    {cart[item.id] ? (
                      <><Check className="mr-2 h-4 w-4" /> Add More</>
                    ) : item.inStock ? (
                      <><ShoppingCart className="mr-2 h-4 w-4" /> Add to Cart</>
                    ) : (
                      "Out of Stock"
                    )}
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>

        {/* Cart Sidebar */}
        <div className="w-full md:w-80 lg:w-96 shrink-0">
          <Card className="sticky top-20 shadow-lg border-primary/20">
            <CardHeader className="bg-muted/50 border-b pb-4">
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" /> 
                Order Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="property">Deliver To</Label>
                <Select value={selectedPropertyId} onValueChange={setSelectedPropertyId}>
                  <SelectTrigger id="property">
                    <SelectValue placeholder="Select property..." />
                  </SelectTrigger>
                  <SelectContent>
                    {properties?.map(p => (
                      <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="divider bg-border h-px w-full my-4" />

              {cartItems.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <ShoppingCart className="h-8 w-8 mx-auto mb-2 opacity-20" />
                  <p>Your cart is empty</p>
                </div>
              ) : (
                <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-2">
                  {cartItems.map(item => (
                    <div key={item.id} className="flex items-center justify-between">
                      <div className="flex-1 pr-2">
                        <p className="text-sm font-medium line-clamp-1">{item.name}</p>
                        <p className="text-xs text-muted-foreground">${item.price.toFixed(2)}</p>
                      </div>
                      <div className="flex items-center gap-2 bg-muted rounded-md border">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-7 w-7 rounded-none" 
                          onClick={() => updateQuantity(item.id, -1)}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="text-sm font-medium w-4 text-center">{item.quantity}</span>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-7 w-7 rounded-none" 
                          onClick={() => updateQuantity(item.id, 1)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
            <CardFooter className="flex-col gap-4 p-4 bg-muted/20 border-t">
              <div className="flex justify-between w-full text-lg font-bold">
                <span>Total</span>
                <span>${cartTotal.toFixed(2)}</span>
              </div>
              <Button 
                className="w-full" 
                size="lg" 
                disabled={cartItems.length === 0 || !selectedPropertyId || createOrder.isPending}
                onClick={handleCheckout}
              >
                {createOrder.isPending ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : null}
                Place Order
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
