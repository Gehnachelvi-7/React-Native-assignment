import React, { useState, useCallback } from 'react';
import {
    View,
    Text,
    FlatList,
    StyleSheet,
    ActivityIndicator,
    Alert,
    TextInput
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiCall } from '../../utils/api';
import ProductItem, { Product } from '../../components/ProductItem';
import { useFocusEffect } from 'expo-router';

export default function Products() {
    const [products, setProducts] = useState<Product[]>([]);
    const [cartItems, setCartItems] = useState<{ [key: string]: number }>({});
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);

    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [])
    );

    const fetchData = async () => {
        setLoading(true);
        try {
            const productsData = await apiCall('/list-products');

            let cartData;
            try {
                cartData = await apiCall('/display-cart', { silent: true });
            } catch {
                cartData = { cart: [] };
            }

            setProducts(productsData.products || []);

            const cartMap: { [key: string]: number } = {};

            if (cartData.cart) {
                cartData.cart.forEach((item: any) => {
                    cartMap[String(item.product_id)] = Number(item.quantity);
                });
            }

            setCartItems(cartMap);

        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to load products');
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateQuantity = async (productId: string | number, newQuantity: number) => {
        try {
            const product = products.find(p => p.product_id === productId);
            if (!product) return;

            const stock = Number(product.stock_quantity);

            if (newQuantity > stock) {
                Alert.alert('Error', `Stock is ${stock}. Cannot add more.`);
                return;
            }

            if (newQuantity <= 0) {
                await apiCall('/remove-from-cart', {
                    method: 'POST',
                    body: { product_id: productId }
                });
            } else {
                await apiCall('/update-cart', {
                    method: 'POST',
                    body: { product_id: productId, quantity: newQuantity }
                });
            }

            await fetchData();

        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to update cart');
        }
    };

    const filteredProducts = products.filter(product =>
        product.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#007AFF" />
            </View>
        );
    }

    return (
        <SafeAreaView edges={['top', 'left', 'right']} style={styles.container}>
            <Text style={styles.title}>Products</Text>

            <View style={styles.searchContainer}>
                <TextInput
                    style={styles.searchInput}
                    placeholder="Search products..."
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                />
            </View>

            <FlatList
                data={filteredProducts}
                renderItem={({ item }) => (
                    <ProductItem
                        item={item}
                        quantity={cartItems[String(item.product_id)] || 0}
                        onUpdateQuantity={handleUpdateQuantity}
                    />
                )}
                keyExtractor={(item) => item.product_id.toString()}
                contentContainerStyle={styles.list}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 10,
    },
    searchContainer: {
        paddingHorizontal: 20,
        paddingBottom: 10,
    },
    searchInput: {
        backgroundColor: '#fff',
        padding: 12,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#e0e0e0',
        fontSize: 16,
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    list: {
        padding: 15,
        paddingBottom: 100,
    },
});