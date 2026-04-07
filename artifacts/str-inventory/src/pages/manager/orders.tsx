import { useState } from "react";
import { 
  useListOrders, 
  useListProperties
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, CheckCircle2, Clock, Truck, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function Orders() {
  const [propertyIdFilter, setPropertyIdFilter] = useState<string>("all");
  
  const { data: properties, isLoading: propsLoading } = useListProperties();
  
  const queryParams = propertyIdFilter !== "all" ? { propertyId: Number(propertyIdFilter) } : {};
  const { data: orders, isLoading: ordersLoading } = useListOrders(queryParams);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':   return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200"><Clock className="mr-1 h-3 w-3" /> Pending</Badge>;
      case 'confirmed': return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200"><Package className="mr-1 h-3 w-3" /> Confirmed</Badge>;
      case 'delivered': return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200"><CheckCircle2 className="mr-1 h-3 w-3" /> Delivered</Badge>;
      case 'cancelled': return <Badge variant="destructive"><Truck className="mr-1 h-3 w-3" />Cancelled</Badge>;
      default:          return <Badge>{status}</Badge>;
    }
  };

  if (propsLoading || ordersLoading) {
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
          <h1 className="text-3xl font-bold tracking-tight">Orders</h1>
          <p className="text-muted-foreground">Track your supply deliveries.</p>
        </div>
      </div>

      <div className="flex justify-end">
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

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order ID</TableHead>
                <TableHead>Property</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Items</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                    <Package className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    No orders found.
                  </TableCell>
                </TableRow>
              ) : (
                orders?.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono text-xs">#{order.id.toString().padStart(6, '0')}</TableCell>
                    <TableCell className="font-medium">{order.propertyName}</TableCell>
                    <TableCell>{format(new Date(order.createdAt), 'MMM d, yyyy')}</TableCell>
                    <TableCell>
                      <div className="text-sm max-w-[200px] truncate" title={order.items.map(i => `${i.quantity}x ${i.itemName}`).join(', ')}>
                        {order.items.map(i => `${i.quantity}x ${i.itemName}`).join(', ')}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium">${order.totalPrice.toFixed(2)}</TableCell>
                    <TableCell>{getStatusBadge(order.status)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
