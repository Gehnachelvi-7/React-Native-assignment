import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export interface CartItemData {
    item_id: number;
    product_id: number;
    name: string;
    quantity: number;
    price: number;
    stock_quantity: number;
    total_price: number;
}

interface CartItemProps {
    item: CartItemData;
    onUpdateQuantity: (productId: number, newQuantity: number) => void;
}

const CartItem: React.FC<CartItemProps> = ({ item, onUpdateQuantity }) => {

    const decrease = () => {
        const newQty = Math.max(0, item.quantity - 1);
        onUpdateQuantity(item.product_id, newQty);
    };

    const increase = () => {
        if (item.quantity < item.stock_quantity) {
            onUpdateQuantity(item.product_id, item.quantity + 1);
        }
    };

    return (
        <View style={styles.card}>
            <View style={styles.info}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.price}>₹{item.price}</Text>
                <Text style={styles.stock}>Stock: {item.stock_quantity}</Text>
                <Text style={styles.total}>
                    Total: ₹{(item.price * item.quantity).toFixed(2)}
                </Text>
            </View>

            <View style={styles.qtyContainer}>
                <TouchableOpacity style={styles.qtyButton} onPress={decrease}>
                    <Text style={styles.qtyText}>-</Text>
                </TouchableOpacity>

                <Text style={styles.quantity}>{item.quantity}</Text>

                <TouchableOpacity style={styles.qtyButton} onPress={increase}>
                    <Text style={styles.qtyText}>+</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: '#fff',
        padding: 15,
        borderRadius: 15,
        marginBottom: 15,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    info: {
        marginBottom: 10,
    },
    name: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    price: {
        fontSize: 15,
        color: '#007AFF',
        marginTop: 5,
    },
    stock: {
        fontSize: 12,
        color: '#666',
        marginTop: 2,
    },
    total: {
        fontSize: 14,
        marginTop: 5,
        fontWeight: '600',
    },
    qtyContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
    },
    qtyButton: {
        backgroundColor: '#f0f0f0',
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
    },
    qtyText: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#007AFF',
    },
    quantity: {
        fontSize: 16,
        fontWeight: '600',
        marginHorizontal: 15,
        minWidth: 20,
        textAlign: 'center',
    },
});

export default CartItem;