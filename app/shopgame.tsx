import { accessibilityText } from '../src/localization/accessibility';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { colors } from '../src/theme/colors';
import { spacing, radii, shadows } from '../src/theme/spacing';
import { Header } from '../src/components/Header';
import { useApp } from '../src/context/AppContext';
import { soundEffects } from '../src/services/soundEffects';
import { audioService } from '../src/services/audioService';
import { formatNumberDigits, toHiDigits, toGujDigits } from '../src/utils/languageData';
import { getTryAgainSpeech } from '../src/utils/feedbackSpeech';
import { GoldCoinIcon, GoldCoinStack, CoinLabel } from '../src/components/common/GoldCoinIcon';
import { Glyph } from '../src/components/fun/KidIcons';
import { useGuestGameGate } from '../src/components/common/GuestGameGate';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { Remote3DImage } from '../src/components/common/Remote3DImage';
import { characterAsset } from '../src/utils/remoteAssets';
import { clayInk } from '../src/theme/clayTheme';
import * as Art from '../src/components/art3d/Art3D';

interface ShopItem {
  id: string;
  nameGu: string;
  nameHi: string;
  nameEn: string;
  icon: string;
  renderKey: string;
  price: number;
}

const SHOP_ITEMS: ShopItem[] = [
  { id: 'item-apple', nameGu: 'સફરજન', nameHi: 'सेब', nameEn: 'Apple', icon: '🍎', renderKey: '3d_fr_apple', price: 2 },
  { id: 'item-banana', nameGu: 'કેળું', nameHi: 'केला', nameEn: 'Banana', icon: '🍌', renderKey: '3d_fr_banana', price: 3 },
  { id: 'item-milk', nameGu: 'દૂધ', nameHi: 'दूध', nameEn: 'Milk', icon: '🥛', renderKey: '3d_milk_glass', price: 5 },
  { id: 'item-choco', nameGu: 'ચોકલેટ', nameHi: 'चॉकलेट', nameEn: 'Chocolate', icon: '🍫', renderKey: '3d_chocolate', price: 4 },
  { id: 'item-pencil', nameGu: 'પેન્સિલ', nameHi: 'पेंसिल', nameEn: 'Pencil', icon: '✏️', renderKey: '3d_pencil', price: 1 },
  { id: 'item-toy', nameGu: 'રમકડું', nameHi: 'खिलौना', nameEn: 'Toy', icon: '🧸', renderKey: '3d_teddy_toy', price: 10 },
  { id: 'item-bread', nameGu: 'બ્રેડ', nameHi: 'ब्रेड', nameEn: 'Bread', icon: '🍞', renderKey: '3d_bread', price: 6 },
  { id: 'item-biscuit', nameGu: 'બિસ્કીટ', nameHi: 'बिस्कुट', nameEn: 'Biscuit', icon: '🍪', renderKey: '3d_biscuit', price: 5 },
];

const COINS = [1, 2, 5, 10];

const SHOP_UI = {
  en: {
    header: 'Shopping Game',
    bannerTitle: 'Kids Grocery & Toy Market',
    bannerSubtitle: 'Pick items and pay the exact amount using coins!',
    shelvesTitle: 'Store Items:',
    addBtn: '+ Add',
    cartTitle: 'Your Shopping Cart',
    itemsCount: (n: number) => `${n} items`,
    emptyCart: 'Cart is empty. Tap items above to add!',
    totalBill: 'Total Amount:',
    tapCoins: 'Count Coins (Tap to Pay):',
    paidLabel: 'Amount Paid: ',
    recount: 'Recount',
    checkout: 'Pay Bill (Checkout)',
    successTitle: 'Exact Payment Received!',
    successDesc: (amt: number) => `You bought items worth ₹${amt} successfully!`,
    bonusText: '+10 Coins Reward!',
    newShopping: 'Shop Again',
    speechAdd: (name: string, price: number) => `${name}, price ${price} rupees`,
    speechEmpty: 'Please add items to your cart first!',
    speechExact: (amt: number) => `Awesome! Exact ${amt} rupees paid!`,
    speechShort: (amt: number) => `Still need ${amt} rupees more!`,
    speechOver: (amt: number) => `You paid extra! Change to return is ${amt} rupees!`,
  },
  gu: {
    header: 'સુપરમાર્કેટ',
    bannerTitle: 'બાળકોનું શાકભાજી અને કિરાણા બજાર',
    bannerSubtitle: 'વસ્તુઓ પસંદ કરો અને સિક્કા ગણીને સાચો હિસાબ ચૂકવો!',
    shelvesTitle: 'દુકાનની વસ્તુઓ:',
    addBtn: '+ ઉમેરો',
    cartTitle: 'તમારી શોપિંગ ટોપલી',
    itemsCount: (n: number) => `${toGujDigits(n)} વસ્તુઓ`,
    emptyCart: 'ટોપલી ખાલી છે. ઉપરથી વસ્તુઓ ઉમેરો!',
    totalBill: 'કુલ બિલ:',
    tapCoins: 'સિક્કા ગણો:',
    paidLabel: 'તમે આપેલા પૈસા: ',
    recount: 'ફરીથી ગણો',
    checkout: 'પૈસા ચૂકવો',
    successTitle: 'હિસાબ સાચો પડ્યો!',
    successDesc: (amt: number) => `તમે કુલ ₹${toGujDigits(amt)} ની ખરીદી સફળતાપૂર્વક કરી!`,
    bonusText: '+૧૦ સિક્કા બોનસ મળ્યા!',
    newShopping: 'નવી ખરીદી કરો',
    speechAdd: (name: string, price: number) => `${name}, કિંમત ${toGujDigits(price)} રૂપિયા`,
    speechEmpty: 'પહેલાં ટોપલીમાં વસ્તુઓ ઉમેરો!',
    speechExact: (amt: number) => `ખૂબ સરસ! પૂરા ₹${toGujDigits(amt)} નો સાચો હિસાબ થયો!`,
    speechShort: (amt: number) => `હજુ ₹${toGujDigits(amt)} રૂપિયા ખૂટે છે!`,
    speechOver: (amt: number) => `તમે વધારે પૈસા આપ્યા! પાછા લેવાના ₹${toGujDigits(amt)} રૂપિયા!`,
  },
  hi: {
    header: 'सुपरमार्केट',
    bannerTitle: 'बच्चों का किराना और खिलौना बाज़ार',
    bannerSubtitle: 'सामान चुनें और सिक्के गिनकर सही हिसाब चुकाएं!',
    shelvesTitle: 'दुकान का सामान:',
    addBtn: '+ जोड़ें',
    cartTitle: 'आपकी शॉपिंग कार्ट',
    itemsCount: (n: number) => `${formatNumberDigits(n, 'hi')} चीजें`,
    emptyCart: 'कार्ट खाली है। ऊपर से सामान जोड़ें!',
    totalBill: 'कुल बिल:',
    tapCoins: 'सिक्के गिनें:',
    paidLabel: 'दिए गए पैसे: ',
    recount: 'फिर से गिनें',
    checkout: 'भुगतान करें',
    successTitle: 'बिल्कुल सही हिसाब!',
    successDesc: (amt: number) => `आपने कुल ₹${formatNumberDigits(amt, 'hi')} की खरीदारी सफलतापूर्वक की!`,
    bonusText: '+१० सिक्के इनाम मिला!',
    newShopping: 'नई खरीदारी करें',
    speechAdd: (name: string, price: number) => `${name}, कीमत ${formatNumberDigits(price, 'hi')} रुपये`,
    speechEmpty: 'पहले कार्ट में सामान जोड़ें!',
    speechExact: (amt: number) => `बहुत बढ़िया! पूरे ₹${formatNumberDigits(amt, 'hi')} का सही भुगतान हुआ!`,
    speechShort: (amt: number) => `अभी ₹${formatNumberDigits(amt, 'hi')} रुपये और चाहिए!`,
    speechOver: (amt: number) => `आपने ज्यादा पैसे दिए! वापस मिलने वाले ₹${formatNumberDigits(amt, 'hi')} रुपये!`,
  },
};

export default function ShopGameScreen() {
  const { speak, addCoins, progress, language } = useApp();

  const activeLang = language || 'en';
  const tUI = SHOP_UI[activeLang as keyof typeof SHOP_UI] || SHOP_UI.en;

  const [cart, setCart] = useState<ShopItem[]>([]);
  const [paidCoins, setPaidCoins] = useState<number[]>([]);
  const [successModal, setSuccessModal] = useState(false);
  const [isCheckoutCompleted, setIsCheckoutCompleted] = useState(false);
  // One game = one correct checkout.
  const guestGate = useGuestGameGate('shopgame', () => {
    setSuccessModal(false);
    audioService.stop();
  });

  useEffect(() => {
    return () => {
      audioService.stop();
      soundEffects.stopAnimalSound();
    };
  }, []);

  // Silence all audio immediately when this screen loses focus or user navigates to another page
  useFocusEffect(
    useCallback(() => {
      return () => {
        audioService.stop();
        soundEffects.stopAnimalSound();
      };
    }, [])
  );

  const cartTotal = cart.reduce((sum, item) => sum + item.price, 0);
  const paidTotal = paidCoins.reduce((sum, c) => sum + c, 0);

  const getItemName = (item: ShopItem) => {
    if (activeLang === 'en') return item.nameEn;
    if (activeLang === 'hi') return item.nameHi;
    return item.nameGu;
  };

  const formatPrice = (p: number) => {
    return formatNumberDigits(p, activeLang);
  };

  const addToCart = (item: ShopItem) => {
    soundEffects.playBubblePop();
    setCart((prev) => [...prev, item]);
    speak(tUI.speechAdd(getItemName(item), item.price), activeLang);
  };

  const removeFromCart = (index: number) => {
    soundEffects.playBubblePop();
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const addCoin = (val: number) => {
    soundEffects.playBubblePop();
    setPaidCoins((prev) => [...prev, val]);
  };

  const clearPaidCoins = () => {
    soundEffects.playBubblePop();
    setPaidCoins([]);
  };

  const handlePay = () => {
    if (cartTotal === 0) {
      speak(tUI.speechEmpty, activeLang);
      return;
    }

    if (paidTotal === cartTotal) {
      if (isCheckoutCompleted) return;
      setIsCheckoutCompleted(true);
      soundEffects.playTadaaa();
      setSuccessModal(true);
      speak(tUI.speechExact(paidTotal), activeLang);
      addCoins(10);
      guestGate.countGame();
    } else if (paidTotal < cartTotal) {
      soundEffects.playBuzzer();
      speak(getTryAgainSpeech(activeLang), activeLang);
    } else {
      soundEffects.playBuzzer();
      speak(getTryAgainSpeech(activeLang), activeLang);
    }
  };

  const handleResetOrder = () => {
    setCart([]);
    setPaidCoins([]);
    setIsCheckoutCompleted(false);
    setSuccessModal(false);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="shopgameBgGrad" />
      <Header title={tUI.header} showBack={true} backHref="/games" />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false} nestedScrollEnabled={true}>
        {/* Banner with Mission */}
        <View style={[styles.missionBanner, shadows.soft]}>
          <Art.HouseArt size={42} />
          <View style={styles.missionTextCol}>
            <Text style={styles.missionTitle}>{tUI.bannerTitle}</Text>
            <Text style={styles.missionSubtitle}>{tUI.bannerSubtitle}</Text>
          </View>
        </View>

        {/* Store Shelves */}
        <Text style={styles.sectionHeading}>{tUI.shelvesTitle}</Text>
        <View style={styles.shelfGrid}>
          {SHOP_ITEMS.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.itemCard, shadows.card]}
              onPress={() => addToCart(item)}
              activeOpacity={0.8}
            >
              <Remote3DImage
                source={characterAsset(item.renderKey)}
                style={styles.item3DImage}
                fallback={<Text style={styles.itemEmoji}>{item.icon}</Text>}
              />
              <Text style={styles.itemName}>{getItemName(item)}</Text>
              <Text style={styles.itemPriceBadge}>₹{formatPrice(item.price)}</Text>
              <View style={styles.addBtn}>
                <Text style={styles.addBtnText}>{tUI.addBtn}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Shopping Cart & Billing Counter */}
        <View style={[styles.checkoutCard, shadows.card]}>
          <View style={styles.checkoutHeader}>
            <Text style={styles.checkoutTitle}>{tUI.cartTitle}</Text>
            <Text style={styles.cartCountText}>{tUI.itemsCount(cart.length)}</Text>
          </View>

          {cart.length === 0 ? (
            <Text style={styles.emptyCartText}>{tUI.emptyCart}</Text>
          ) : (
            <View style={styles.cartItemsList}>
              {cart.map((cItem, idx) => (
                <View key={`cart-${idx}`} style={styles.cartItemRow}>
                  <View style={styles.cartItem3DWrap}>
                    <Remote3DImage
                      source={characterAsset(cItem.renderKey)}
                      style={styles.cartItem3DImage}
                      fallback={<Text style={styles.cartItemIcon}>{cItem.icon}</Text>}
                    />
                  </View>
                  <Text style={styles.cartItemName}>{getItemName(cItem)}</Text>
                  <Text style={styles.cartItemPrice}>₹{formatPrice(cItem.price)}</Text>
                  <TouchableOpacity
                    style={styles.removeBtn}
                    onPress={() => removeFromCart(idx)}
                    hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
                    accessibilityRole="button"
                    accessibilityLabel={accessibilityText(language, "Remove item")}
                  >
                    <Glyph name="close" size={13} color={'#E74C3C'} strokeWidth={3} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* Bill Calculation */}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{tUI.totalBill}</Text>
            <Text style={styles.totalValue}>₹{formatPrice(cartTotal)}</Text>
          </View>

          {/* Cash Drawer / Coins to Pay */}
          <View style={styles.cashDrawer}>
            <Text style={styles.drawerTitle}>{tUI.tapCoins}</Text>
            <View style={styles.coinsRow}>
              {COINS.map((cVal) => (
                <TouchableOpacity
                  key={`coin-${cVal}`}
                  style={[styles.coinButton, shadows.soft]}
                  onPress={() => addCoin(cVal)}
                  activeOpacity={0.8}
                >
                  <GoldCoinIcon size={26} />
                  <Text style={styles.coinText}>₹{formatPrice(cVal)}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Currently paid amount */}
            <View style={styles.paidStatusRow}>
              <Text style={styles.paidLabel}>
                {tUI.paidLabel}<Text style={styles.paidAmount}>₹{formatPrice(paidTotal)}</Text>
              </Text>
              {paidCoins.length > 0 && (
                <TouchableOpacity onPress={clearPaidCoins} style={styles.clearCoinsBtn}>
                  <Text style={styles.clearCoinsText}>{tUI.recount}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Pay Button */}
          <TouchableOpacity
            style={[styles.payButton, cartTotal === 0 && styles.payButtonDisabled]}
            onPress={handlePay}
            activeOpacity={0.8}
          >
            <CoinLabel align="center" size={22} textStyle={styles.payButtonText}>{tUI.checkout}</CoinLabel>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Success Modal */}
      <Modal visible={successModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.successBox, shadows.card]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 8 }}>
              <Art.ShopCartArt size={52} />
              <GoldCoinStack size={34} />
            </View>
            <Text style={styles.successTitle}>{tUI.successTitle}</Text>
            <Text style={styles.successDesc}>
              {tUI.successDesc(cartTotal)}
            </Text>
            <CoinLabel align="center" size={20} textStyle={styles.rewardText}>{tUI.bonusText}</CoinLabel>

            <TouchableOpacity style={styles.nextShoppingBtn} onPress={() => guestGate.guard(handleResetOrder)}>
              <Text style={styles.nextShoppingText}>{tUI.newShopping}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {guestGate.modal}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl * 2,
  },
  missionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#45D3BF',
    borderRadius: 28,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    borderTopWidth: 2,
    borderTopColor: '#7BE0D2',
    borderBottomWidth: 8,
    borderBottomColor: '#1C9F8C',
    gap: spacing.md,
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  missionEmoji: {
    fontSize: 36,
  },
  missionTextCol: {
    flex: 1,
  },
  missionTitle: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: '900',
    color: '#FFFFFF',
    textShadowColor: '#1C9F8C',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 1,
  },
  missionSubtitle: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 2,
  },
  sectionHeading: {
    fontSize: 20,
    fontWeight: '900',
    color: clayInk.ink,
    marginBottom: spacing.md,
  },
  shelfGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  itemCard: {
    width: '47%',
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    padding: spacing.md,
    alignItems: 'center',
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 7,
    borderBottomColor: '#FFB547',
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  item3DImage: {
    width: 68,
    height: 68,
    marginBottom: spacing.xs,
  },
  itemEmoji: {
    fontSize: 42,
    marginBottom: spacing.xs,
  },
  itemName: {
    fontSize: 17,
    fontWeight: '900',
    color: clayInk.ink,
  },
  itemPriceBadge: {
    fontSize: 16,
    fontWeight: '900',
    color: '#D98318',
    marginVertical: 4,
  },
  addBtn: {
    backgroundColor: '#FFD84A',
    borderTopWidth: 2,
    borderTopColor: '#FFE88A',
    borderBottomWidth: 4,
    borderBottomColor: '#D9A000',
    paddingHorizontal: spacing.lg,
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: radii.full,
    marginTop: 4,
  },
  addBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#6B3300',
  },
  checkoutCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 30,
    padding: spacing.lg,
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 8,
    borderBottomColor: '#5CC6FF',
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  checkoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: '#EEF2FA',
    paddingBottom: spacing.sm,
    marginBottom: spacing.md,
  },
  checkoutTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: clayInk.ink,
  },
  cartCountText: {
    fontSize: 15,
    color: clayInk.sub,
    fontWeight: '800',
  },
  emptyCartText: {
    fontSize: 15,
    color: clayInk.sub,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  cartItemsList: {
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  cartItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: '#F8F9F9',
  },
  cartItem3DWrap: {
    width: 32,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  cartItem3DImage: {
    width: 28,
    height: 28,
  },
  cartItemIcon: {
    fontSize: 22,
    width: 32,
  },
  cartItemName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  cartItemPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: '#E67E22',
    marginRight: spacing.md,
  },
  removeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FF7563',
    borderBottomWidth: 3,
    borderBottomColor: '#CF4232',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFF8EE',
    padding: spacing.md,
    borderRadius: 20,
    borderBottomWidth: 4,
    borderBottomColor: '#F2DFC2',
    marginBottom: spacing.lg,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '900',
    color: clayInk.ink,
  },
  totalValue: {
    fontSize: 24,
    fontWeight: '900',
    color: '#D98318',
  },
  cashDrawer: {
    backgroundColor: '#FFF8EE',
    borderBottomWidth: 5,
    borderBottomColor: '#FFCE85',
    borderRadius: 22,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  drawerTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: clayInk.ink,
    marginBottom: spacing.sm,
  },
  coinsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: spacing.md,
  },
  coinButton: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#D98318',
    borderRadius: radii.full,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
  },
  coinSymbol: {
    fontSize: 18,
  },
  coinText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#6B3300',
  },
  paidStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paidLabel: {
    fontSize: 15,
    fontWeight: '900',
    color: clayInk.ink,
  },
  paidAmount: {
    fontSize: 18,
    fontWeight: '900',
    color: '#46A835',
  },
  clearCoinsBtn: {
    padding: spacing.xs,
  },
  clearCoinsText: {
    fontSize: 15,
    color: '#CF4232',
    fontWeight: '900',
  },
  payButton: {
    backgroundColor: '#7FD86C',
    borderTopWidth: 2,
    borderTopColor: '#A5E496',
    borderBottomWidth: 6,
    borderBottomColor: '#46A835',
    borderRadius: 26,
    minHeight: 54,
    justifyContent: 'center',
    alignItems: 'center',
  },
  payButtonDisabled: {
    opacity: 0.5,
  },
  payButtonText: {
    color: '#1F5A14',
    fontSize: 18,
    fontWeight: '900',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(40, 30, 90, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  successBox: {
    backgroundColor: '#FFF9F0',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderBottomWidth: 9,
    borderBottomColor: '#E8D3B4',
    borderRadius: radii.card + 6,
    padding: spacing.xl,
    alignItems: 'center',
    maxWidth: 360,
    width: '100%',
  },
  successEmoji: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  successTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#CF4232',
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  successDesc: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '700',
    color: clayInk.sub,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  rewardText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#6B3300',
    backgroundColor: '#FFD84A',
    borderBottomWidth: 4,
    borderBottomColor: '#D9A000',
    borderRadius: 20,
    overflow: 'hidden',
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginBottom: spacing.xl,
  },
  nextShoppingBtn: {
    backgroundColor: '#7FD86C',
    borderTopWidth: 2,
    borderTopColor: '#A5E496',
    borderBottomWidth: 6,
    borderBottomColor: '#46A835',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.full,
  },
  nextShoppingText: {
    color: '#1F5A14',
    fontSize: 17,
    fontWeight: '900',
  },
});
