import { 
  useListNotifications, 
  useMarkNotificationRead,
  getListNotificationsQueryKey,
  getGetDashboardSummaryQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Bell, Package, AlertTriangle, CheckCircle2, Clock, ArrowLeft } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { useRole } from "@/hooks/use-role";

export default function Notifications() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { role } = useRole();
  const { data: notifications, isLoading } = useListNotifications();
  const markRead = useMarkNotificationRead();

  const handleMarkRead = (id: number) => {
    markRead.mutate({ id }, {
      onSuccess: () => {
        // Optimistic update could go here
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: () => {
        toast({ title: "Failed to update notification", variant: "destructive" });
      }
    });
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'low_stock': return <AlertTriangle className="h-5 w-5 text-destructive" />;
      case 'order_placed': return <Package className="h-5 w-5 text-primary" />;
      case 'order_confirmed': return <Clock className="h-5 w-5 text-yellow-500" />;
      case 'order_delivered': return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      default: return <Bell className="h-5 w-5 text-muted-foreground" />;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto w-full">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto w-full">
      <div className="flex items-center gap-4">
        <Link href={role === "manager" ? "/manager" : "/"}>
          <Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="text-muted-foreground">Alerts and updates for your properties.</p>
        </div>
      </div>

      <div className="space-y-3">
        {notifications?.length === 0 ? (
          <div className="text-center py-16 border rounded-lg bg-card text-muted-foreground">
            <Bell className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p>You're all caught up!</p>
          </div>
        ) : (
          notifications?.map((notif) => (
            <Card key={notif.id} className={`transition-colors ${notif.read ? 'opacity-70 bg-muted/20' : 'border-primary/30 shadow-sm'}`}>
              <CardContent className="p-4 flex items-start gap-4">
                <div className={`mt-1 p-2 rounded-full ${notif.read ? 'bg-muted' : 'bg-primary/10'}`}>
                  {getIcon(notif.type)}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start gap-2">
                    <p className={`font-medium ${notif.read ? 'text-muted-foreground' : 'text-foreground'}`}>
                      {notif.propertyName}
                    </p>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
                    </span>
                  </div>
                  <p className={`text-sm mt-1 ${notif.read ? 'text-muted-foreground' : 'text-foreground'}`}>
                    {notif.message}
                  </p>
                </div>
                {!notif.read && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="text-xs shrink-0" 
                    onClick={() => handleMarkRead(notif.id)}
                    disabled={markRead.isPending}
                  >
                    Mark read
                  </Button>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
