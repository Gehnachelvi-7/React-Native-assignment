// frontend/app/checkout.tsx
import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    Alert,
    ScrollView,
    KeyboardAvoidingView,
    Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, Stack } from 'expo-router';
import { apiCall } from '../utils/api';

export default function Checkout() {

    const router = useRouter();

    const [street, setStreet] = useState('');
    const [city, setCity] = useState('');
    const [state, setState] = useState('');
    const [pincode, setPincode] = useState('');
    const [loading, setLoading] = useState(false);

    const placeOrder = async () => {
        if (!street || !city || !state || !pincode) {
            Alert.alert('Error', 'Please fill all fields');
            return;
        }

        setLoading(true);
        try {
            const res = await apiCall('/place-order', {
                method: 'POST',
                body: {
                    address: { street, city, state, pincode }
                }
            });

            Alert.alert('Success', 'Order placed successfully!');
            router.replace('/(tabs)');
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to place order');
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <Stack.Screen options={{ title: 'Checkout' }} />

            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={{ flex: 1 }}
            >
                <ScrollView contentContainerStyle={styles.content}>
                    <Text style={styles.title}>Shipping Address</Text>

                    <TextInput
                        style={styles.input}
                        placeholder="Street"
                        value={street}
                        onChangeText={setStreet}
                    />

                    <TextInput
                        style={styles.input}
                        placeholder="City"
                        value={city}
                        onChangeText={setCity}
                    />

                    <View style={styles.row}>
                        <TextInput
                            style={[styles.input, styles.half]}
                            placeholder="State"
                            value={state}
                            onChangeText={setState}
                        />

                        <TextInput
                            style={[styles.input, styles.half]}
                            placeholder="Pincode"
                            value={pincode}
                            onChangeText={setPincode}
                            keyboardType="numeric"
                        />
                    </View>

                    <TouchableOpacity
                        style={styles.button}
                        onPress={placeOrder}
                        disabled={loading}
                    >
                        <Text style={styles.buttonText}>
                            {loading ? 'Placing Order...' : 'Place Order'}
                        </Text>
                    </TouchableOpacity>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    content: {
        padding: 20,
    },
    title: {
        fontSize: 22,
        fontWeight: 'bold',
        marginBottom: 20,
    },
    input: {
        backgroundColor: '#f5f5f5',
        padding: 15,
        borderRadius: 10,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: '#e0e0e0',
    },
    row: {
        flexDirection: 'row',
        gap: 10,
    },
    half: {
        flex: 1,
    },
    button: {
        backgroundColor: '#34C759',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 10,
    },
    buttonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
});