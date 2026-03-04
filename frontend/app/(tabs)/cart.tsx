// frontend/app/(tabs)/cart.tsx
import React, { useState, useCallback } from 'react';
import {
    View,
    Text,
    KeyboardAvoidingView,
    Platform,
    FlatList,
    ActivityIndicator,
    StyleSheet,
    TouchableOpacity,
    Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import CartItem, { CartItemData } from '../../components/CartItem';
import { apiCall } from '../../utils/api';

export default function Cart() {

    const [cartItems, setCartItems] = useState<CartItemData[]>([]);
    const [totalPrice, setTotalPrice] = useState<number>(0);
    const [loading, setLoading] = useState<boolean>(true);
    const router = useRouter();

    useFocusEffect(
        useCallback(() => {
            fetchCart();
        }, [])
    );

    const fetchCart = async () => {
        setLoading(true);
        try {
            const data = await apiCall('/display-cart');
            setCartItems(data.cart || []);
            setTotalPrice(Number(data.totalPrice) || 0);
        } catch (error: any) {
            console.error(error);
            Alert.alert('Error', error.message || 'Failed to load cart');
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateQuantity = async (productId: number, newQuantity: number) => {
        try {
            if (newQuantity === 0) {
                await apiCall('/remove-from-cart', {
                    method: 'POST',
                    body: { product_id: productId },
                });
            } else {
                await apiCall('/update-cart', {
                    method: 'POST',
                    body: { product_id: productId, quantity: newQuantity },
                });
            }

            await fetchCart();
        } catch (error: any) {
            console.error(error);
            Alert.alert('Error', error.message || 'Failed to update cart');
        }
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#007AFF" />
            </View>
        );
    }

    return (
        <SafeAreaView edges={['top', 'left', 'right']} style={styles.container}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={{ flex: 1 }}
            >
                <Text style={styles.title}>My Cart</Text>

                {cartItems.length === 0 ? (
                    <View style={styles.center}>
                        <Text>Your cart is empty.</Text>
                    </View>
                ) : (
                    <>
                        <FlatList
                            data={cartItems}
                            renderItem={({ item }) => (
                                <CartItem
                                    item={item}
                                    onUpdateQuantity={handleUpdateQuantity}
                                />
                            )}
                            keyExtractor={(item) => item.product_id.toString()}
                            contentContainerStyle={styles.list}
                        />

                        <View style={styles.footer}>
                            <Text style={styles.total}>
                                Total: ₹{totalPrice.toFixed(2)}
                            </Text>

                            <TouchableOpacity
                                style={styles.checkoutButton}
                                onPress={() => router.push('/checkout')}
                            >
                                <Text style={styles.checkoutText}>
                                    Proceed to Checkout
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </>
                )}
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        padding: 20,
    },
    list: {
        paddingHorizontal: 15,
        paddingBottom: 120,
    },
    footer: {
        padding: 20,
        backgroundColor: '#fff',
        borderTopWidth: 1,
        borderColor: '#eee',
    },
    total: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    checkoutButton: {
        backgroundColor: '#34C759',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
    },
    checkoutText: {
        color: '#fff',
        fontWeight: '600',
        fontSize: 16,
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
});