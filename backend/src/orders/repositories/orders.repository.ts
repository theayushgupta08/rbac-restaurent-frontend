import { Injectable } from '@nestjs/common';
// import { PrismaService } from '../../common/prisma/prisma.service';
import { Order, OrderStatus, UserRole, Country, OrderItem, MenuItem } from '@prisma/client';
import {
  staticOrders,
  staticOrderItems,
  staticRestaurants,
  staticMenuItems,
  staticUsers,
  addOrder,
  updateOrder,
  addOrderItem,
  updateOrderItem,
  getOrderItemsByOrderId,
} from '../../common/data/static-data';

type OrderWithItems = Order & {
  orderItems: (OrderItem & { menuItem: MenuItem })[];
  restaurant: any;
};

type OrderWithItemsAndUser = Order & {
  orderItems: (OrderItem & { menuItem: MenuItem })[];
  restaurant: any;
  user: {
    id: string;
    name: string;
    email: string;
    country: Country;
  };
};

@Injectable()
export class OrdersRepository {
  // constructor(private prisma: PrismaService) {}

  async create(
    userId: string,
    restaurantId: string,
    country: Country,
  ): Promise<OrderWithItems> {
    // Using static data instead of database
    // return this.prisma.order.create({...});

    const orderId = `order-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newOrder: Order = {
      id: orderId,
      userId,
      restaurantId,
      country,
      status: OrderStatus.CREATED,
      totalAmount: 0 as any,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    addOrder(newOrder);
    const restaurant = staticRestaurants.find(r => r.id === restaurantId);

    return {
      ...newOrder,
      orderItems: [],
      restaurant: restaurant || null,
    };
  }

  async findById(
    id: string,
    userRole: UserRole,
    userCountry: Country,
    userId?: string,
  ): Promise<OrderWithItemsAndUser | null> {
    // Using static data instead of database
    // return this.prisma.order.findFirst({...});

    let order = staticOrders.find(o => o.id === id);

    if (!order) {
      return null;
    }

    // Country-based access control
    if (userRole !== UserRole.ADMIN && order.country !== userCountry) {
      return null;
    }

    // For non-ADMIN users, they can only see their own orders
    if (userRole !== UserRole.ADMIN && userId && order.userId !== userId) {
      return null;
    }

    const orderItems = getOrderItemsByOrderId(id).map(item => {
      const menuItem = staticMenuItems.find(m => m.id === item.menuItemId);
      return {
        ...item,
        menuItem: menuItem!,
      };
    });

    const restaurant = staticRestaurants.find(r => r.id === order.restaurantId);
    const user = staticUsers.find(u => u.id === order.userId);

    return {
      ...order,
      orderItems,
      restaurant: restaurant || null,
      user: user ? {
        id: user.id,
        name: user.name,
        email: user.email,
        country: user.country,
      } : {
        id: '',
        name: '',
        email: '',
        country: Country.India,
      },
    };
  }

  async addItem(
    orderId: string,
    menuItemId: string,
    quantity: number,
  ): Promise<OrderWithItems> {
    // Using static data instead of database
    // Get menu item to calculate price
    const menuItem = staticMenuItems.find(m => m.id === menuItemId);

    if (!menuItem) {
      throw new Error('Menu item not found');
    }

    // Check if item already exists in order
    const existingItem = staticOrderItems.find(
      item => item.orderId === orderId && item.menuItemId === menuItemId,
    );

    if (existingItem) {
      // Update quantity
      updateOrderItem(existingItem.id, {
        quantity: existingItem.quantity + quantity,
      });
    } else {
      // Create new order item
      const itemId = `item-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      addOrderItem({
        id: itemId,
        orderId,
        menuItemId,
        quantity,
      });
    }

    // Recalculate total
    const orderItems = getOrderItemsByOrderId(orderId);
    const totalAmount = orderItems.reduce(
      (sum, item) => {
        const menuItem = staticMenuItems.find(m => m.id === item.menuItemId);
        return sum + Number(menuItem?.price || 0) * item.quantity;
      },
      0,
    );

    const order = updateOrder(orderId, { totalAmount: totalAmount as any });
    if (!order) {
      throw new Error('Order not found');
    }

    const restaurant = staticRestaurants.find(r => r.id === order.restaurantId);
    const itemsWithMenu = orderItems.map(item => {
      const menuItem = staticMenuItems.find(m => m.id === item.menuItemId);
      return {
        ...item,
        menuItem: menuItem!,
      };
    });

    return {
      ...order,
      orderItems: itemsWithMenu,
      restaurant: restaurant || null,
    };
  }

  async checkout(orderId: string): Promise<OrderWithItems> {
    // Using static data instead of database
    // return this.prisma.order.update({...});

    const order = updateOrder(orderId, { status: OrderStatus.PAID });
    if (!order) {
      throw new Error('Order not found');
    }

    const orderItems = getOrderItemsByOrderId(orderId).map(item => {
      const menuItem = staticMenuItems.find(m => m.id === item.menuItemId);
      return {
        ...item,
        menuItem: menuItem!,
      };
    });

    const restaurant = staticRestaurants.find(r => r.id === order.restaurantId);

    return {
      ...order,
      orderItems,
      restaurant: restaurant || null,
    };
  }

  async cancel(orderId: string): Promise<OrderWithItems> {
    // Using static data instead of database
    // return this.prisma.order.update({...});

    const order = updateOrder(orderId, { status: OrderStatus.CANCELLED });
    if (!order) {
      throw new Error('Order not found');
    }

    const orderItems = getOrderItemsByOrderId(orderId).map(item => {
      const menuItem = staticMenuItems.find(m => m.id === item.menuItemId);
      return {
        ...item,
        menuItem: menuItem!,
      };
    });

    const restaurant = staticRestaurants.find(r => r.id === order.restaurantId);

    return {
      ...order,
      orderItems,
      restaurant: restaurant || null,
    };
  }

  async findByUserId(
    userId: string,
    userRole: UserRole,
    userCountry: Country,
  ): Promise<OrderWithItemsAndUser[]> {
    // Using static data instead of database
    // return this.prisma.order.findMany({...});

    let orders = [...staticOrders];

    if (userRole !== UserRole.ADMIN) {
      orders = orders.filter(
        o => o.country === userCountry && o.userId === userId,
      );
    } else {
      // ADMIN can see all orders from all countries
      // No filtering needed
    }

    // Sort by createdAt descending
    orders.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return orders.map(order => {
      const orderItems = getOrderItemsByOrderId(order.id).map(item => {
        const menuItem = staticMenuItems.find(m => m.id === item.menuItemId);
        return {
          ...item,
          menuItem: menuItem!,
        };
      });

      const restaurant = staticRestaurants.find(r => r.id === order.restaurantId);
      const user = staticUsers.find(u => u.id === order.userId);

      // Ensure user object is always included with proper structure
      const userData = user ? {
        id: user.id,
        name: user.name,
        email: user.email,
        country: user.country,
      } : {
        id: order.userId || '',
        name: 'Unknown User',
        email: '',
        country: order.country || Country.India,
      };

      return {
        ...order,
        orderItems,
        restaurant: restaurant || null,
        user: userData,
      };
    });
  }
}
