import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import {
  useListMarketplaceItems,
  useListProperties,
  useCreateOrder,
  getListOrdersQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  ShoppingCart, Plus, Minus, Check, Loader2, PackageSearch, X, Tag, ChevronRight,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  unit: string;
}

function CartSheet({
  open,
  onClose,
  cart,
  properties,
  selectedPropertyId,
  setSelectedPropertyId,
  updateQuantity,
  onCheckout,
  isPlacing,
}: {
  open: boolean;
  onClose: () => void;
  cart: Record<number, CartItem>;
  properties: any[] | undefined;
  selectedPropertyId: string;
  setSelectedPropertyId: (id: string) => void;
  updateQuantity: (id: number, delta: number) => void;
  onCheckout: () => void;
  isPlacing: boolean;
}) {
  const cartItems = Object.values(cart);
  const cartTotal = cartItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-5 pt-5 pb-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Your Cart
            {cartItems.length > 0 && (
              <Badge className="ml-1 text-xs">{cartItems.reduce((s, i) => s + i.quantity, 0)} items</Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Deliver to */}
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Deliver to</Label>
            <Select value={selectedPropertyId} onValueChange={setSelectedPropertyId}>
              <SelectTrigger>
                <SelectValue placeholder="Select property..." />
              </SelectTrigger>
              <SelectContent>
                {properties?.map(p => (
                  <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Items */}
          {cartItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
              <ShoppingCart className="h-10 w-10 mb-3 opacity-20" />
              <p className="text-sm">Your cart is empty</p>
              <p className="text-xs mt-1">Add items from the marketplace to get started.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {cartItems.map(item => (
                <div key={item.id} className="flex items-center gap-3 p-3 rounded-lg border bg-card">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium leading-tight">{item.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      ${item.price.toFixed(2)} / {item.unit} · Subtotal: ${(item.price * item.quantity).toFixed(2)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border bg-muted">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-none rounded-l-lg hover:bg-background"
                      onClick={() => updateQuantity(item.id, -1)}
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="text-sm font-semibold w-6 text-center">{item.quantity}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-none rounded-r-lg hover:bg-background"
                      onClick={() => updateQuantity(item.id, 1)}
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer with total + checkout */}
        <div className="px-5 py-4 border-t bg-muted/30 space-y-3 flex-shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Subtotal ({cartItems.reduce((s, i) => s + i.quantity, 0)} items)</span>
            <span className="text-xl font-bold">${cartTotal.toFixed(2)}</span>
          </div>
          <Button
            className="w-full h-11 text-base font-semibold gap-2"
            disabled={cartItems.length === 0 || !selectedPropertyId || isPlacing}
            onClick={onCheckout}
          >
            {isPlacing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShoppingCart className="h-4 w-4" />
            )}
            {isPlacing ? "Placing Order…" : "Place Order"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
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
  const [cartOpen, setCartOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const { data: properties, isLoading: propsLoading } = useListProperties();
  const { data: items, isLoading: itemsLoading } = useListMarketplaceItems();
  const createOrder = useCreateOrder();

  useEffect(() => {
    if (amenityParam && items && Object.keys(cart).length === 0) {
      const match = items.find(i => i.amenityId === Number(amenityParam));
      if (match) {
        setCart({
          [match.id]: {
            id: match.id,
            name: match.name,
            price: match.price,
            quantity: 1,
            unit: match.unit,
          },
        });
        setCartOpen(true);
      }
    }
  }, [amenityParam, items]);

  const addToCart = (item: any) => {
    setCart(prev => {
      const existing = prev[item.id];
      if (existing) {
        return { ...prev, [item.id]: { ...existing, quantity: existing.quantity + 1 } };
      }
      return { ...prev, [item.id]: { id: item.id, name: item.name, price: item.price, quantity: 1, unit: item.unit } };
    });
  };

  const updateQuantity = (id: number, delta: number) => {
    setCart(prev => {
      const existing = prev[id];
      if (!existing) return prev;
      const newQty = existing.quantity + delta;
      if (newQty <= 0) {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: { ...existing, quantity: newQty } };
    });
  };

  const cartItems = Object.values(cart);
  const cartTotal = cartItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const cartCount = cartItems.reduce((s, i) => s + i.quantity, 0);

  const handleCheckout = () => {
    if (!selectedPropertyId) {
      toast({ title: "Property Required", description: "Select a property for delivery.", variant: "destructive" });
      return;
    }
    if (cartItems.length === 0) return;

    createOrder.mutate(
      {
        data: {
          propertyId: Number(selectedPropertyId),
          items: cartItems.map(item => ({ marketplaceItemId: item.id, quantity: item.quantity })),
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Order placed!", description: "Your supplies are on their way." });
          setCart({});
          setCartOpen(false);
          queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
          setTimeout(() => setLocation("/manager/orders"), 800);
        },
        onError: (err) => {
          toast({ title: "Checkout failed", description: String(err), variant: "destructive" });
        },
      }
    );
  };

  const categories = ["all", ...Array.from(new Set(items?.map(i => i.category) ?? []))];
  const filteredItems = categoryFilter === "all"
    ? items
    : items?.filter(i => i.category === categoryFilter);

  if (propsLoading || itemsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-64 w-full" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-24 md:pb-8">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Marketplace</h1>
          <p className="text-sm text-muted-foreground">Order verified supplies for your properties.</p>
        </div>

        {/* Desktop cart button */}
        <Button
          variant="outline"
          className="hidden md:flex items-center gap-2 relative"
          onClick={() => setCartOpen(true)}
        >
          <ShoppingCart className="h-4 w-4" />
          View Cart
          {cartCount > 0 && (
            <Badge className="ml-1 text-xs h-5 min-w-5 px-1">{cartCount}</Badge>
          )}
          {cartTotal > 0 && (
            <span className="text-muted-foreground">· ${cartTotal.toFixed(2)}</span>
          )}
        </Button>
      </div>

      {/* Category filter chips */}
      {categories.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0 scrollbar-hide">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                categoryFilter === cat
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-foreground"
              }`}
            >
              {cat === "all" ? "All Products" : cat}
            </button>
          ))}
        </div>
      )}

      {/* Product grid */}
      {filteredItems?.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <PackageSearch className="h-12 w-12 mb-4 opacity-20" />
          <p className="text-sm">No products in this category.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
          {filteredItems?.map(item => {
            const inCart = !!cart[item.id];
            const qty = cart[item.id]?.quantity ?? 0;

            return (
              <Card
                key={item.id}
                className={`flex flex-col overflow-hidden transition-all ${
                  !item.inStock
                    ? "opacity-60"
                    : inCart
                    ? "border-primary/60 ring-1 ring-primary/20"
                    : "hover:border-primary/40 hover:shadow-sm"
                }`}
              >
                {/* Product image area */}
                <div className="bg-muted h-32 sm:h-40 flex items-center justify-center relative">
                  <PackageSearch className="h-12 w-12 text-muted-foreground/30" />
                  {!item.inStock && (
                    <div className="absolute inset-0 bg-background/60 flex items-center justify-center">
                      <Badge variant="outline" className="text-xs">Out of Stock</Badge>
                    </div>
                  )}
                  {inCart && item.inStock && (
                    <div className="absolute top-2 right-2">
                      <Badge className="text-[10px] h-5 px-1.5 bg-primary">{qty}</Badge>
                    </div>
                  )}
                </div>

                <CardContent className="p-3 flex-1 space-y-1">
                  <h3 className="font-semibold text-sm leading-tight line-clamp-2">{item.name}</h3>
                  {item.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                  )}
                  <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                    <span className="font-bold text-primary">${item.price.toFixed(2)}</span>
                    <span className="text-[10px] text-muted-foreground">/ {item.unit}</span>
                    <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                      {item.category}
                    </span>
                  </div>
                  {item.availableQuantity != null && (
                    <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                        item.availableQuantity === 0
                          ? "bg-red-100 text-red-700"
                          : item.availableQuantity <= 5
                          ? "bg-amber-100 text-amber-700"
                          : "bg-emerald-100 text-emerald-700"
                      }`}>
                        {item.availableQuantity === 0 ? "Out of stock" : `${item.availableQuantity} left`}
                      </span>
                      {(item.pendingQuantity ?? 0) > 0 && (
                        <span className="text-[10px] text-amber-600">{item.pendingQuantity} pending</span>
                      )}
                    </div>
                  )}
                </CardContent>

                <CardFooter className="p-3 pt-0">
                  {!item.inStock ? (
                    <Button className="w-full h-8 text-xs" variant="outline" disabled>
                      Out of Stock
                    </Button>
                  ) : inCart ? (
                    <div className="flex items-center justify-between w-full gap-2">
                      <div className="flex items-center gap-1 rounded-lg border bg-muted flex-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-none rounded-l-lg hover:bg-background flex-shrink-0"
                          onClick={() => updateQuantity(item.id, -1)}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="text-sm font-semibold flex-1 text-center">{qty}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-none rounded-r-lg hover:bg-background flex-shrink-0"
                          onClick={() => updateQuantity(item.id, 1)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-8 w-8 flex-shrink-0"
                        onClick={() => setCartOpen(true)}
                        title="View cart"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      className="w-full h-8 text-xs gap-1.5"
                      onClick={() => addToCart(item)}
                    >
                      <Plus className="h-3 w-3" />
                      Add to Cart
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Mobile floating cart button */}
      {cartCount > 0 && (
        <div className="fixed bottom-20 left-0 right-0 px-4 md:hidden z-40">
          <button
            onClick={() => setCartOpen(true)}
            className="w-full flex items-center justify-between gap-3 bg-primary text-primary-foreground rounded-xl px-4 py-3 shadow-lg active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center gap-2">
              <div className="relative">
                <ShoppingCart className="h-5 w-5" />
                <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-primary text-[9px] font-bold">
                  {cartCount}
                </span>
              </div>
              <span className="font-semibold text-sm">View Cart</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="font-bold">${cartTotal.toFixed(2)}</span>
              <ChevronRight className="h-4 w-4 opacity-80" />
            </div>
          </button>
        </div>
      )}

      {/* Cart dialog */}
      <CartSheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        properties={properties}
        selectedPropertyId={selectedPropertyId}
        setSelectedPropertyId={setSelectedPropertyId}
        updateQuantity={updateQuantity}
        onCheckout={handleCheckout}
        isPlacing={createOrder.isPending}
      />
    </div>
  );
}
