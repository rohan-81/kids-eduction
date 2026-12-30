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
import { CloudIcon, GlassEdge, GradientFill } from '../src/components/cloud';
import { RupeeCoinVisual } from '../src/components/MathCardVisuals';
import * as Art from '../src/components/art3d/Art3D';
import { cloudColors, cloudFont, cloudShadow } from '../src/theme/cloudTheme';
import { useCloudStyles } from '../src/components/games/useCloudStyles';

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
  const styles = useCloudStyles(baseStyles);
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
        <View style={styles.missionBanner}>
          <View style={styles.missionTextCol}>
            <Text style={styles.missionTitle}>{tUI.bannerTitle}</Text>
            <Text style={styles.missionSubtitle}>{tUI.bannerSubtitle}</Text>
          </View>
          <View style={styles.missionArtBubble}>
            <Art.HouseArt size={40} />
          </View>
        </View>

        {/* Store Shelves */}
        <Text style={styles.sectionHeading}>{tUI.shelvesTitle}</Text>
        <View style={styles.shelfGrid}>
          {SHOP_ITEMS.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.itemCard}
              onPress={() => addToCart(item)}
              activeOpacity={0.8}
            >
              <GradientFill colors={['#FFF6EF', '#FFE2CF']} />
              <GlassEdge radius={28} />
              <Remote3DImage
                source={characterAsset(item.renderKey)}
                style={styles.item3DImage}
                fallback={<Text style={styles.itemEmoji}>{item.icon}</Text>}
              />
              <Text style={styles.itemName}>{getItemName(item)}</Text>
              <View style={styles.itemPricePill}>
                <Text style={styles.itemPriceBadge}>₹{formatPrice(item.price)}</Text>
              </View>
              <View style={styles.addBtn}>
                <Text style={styles.addBtnText}>{tUI.addBtn}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Shopping Cart & Billing Counter */}
        <View style={styles.checkoutCard}>
          <View style={styles.cartTray}>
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
                    <CloudIcon name="close" size={14} color={cloudColors.navy} strokeWidth={3} />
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
          </View>

          {/* Cash Drawer / Coins to Pay */}
          <View style={styles.cashDrawer}>
            <Text style={styles.drawerTitle}>{tUI.tapCoins}</Text>
            <View style={styles.coinsRow}>
              {COINS.map((cVal) => (
                <TouchableOpacity
                  key={`coin-${cVal}`}
                  style={styles.coinButton}
                  onPress={() => addCoin(cVal)}
                  activeOpacity={0.8}
                >
                  <RupeeCoinVisual value={cVal as 1 | 2 | 5 | 10} size={52} language={language} />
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
        </View>
      </ScrollView>

      {/* Pinned bill + pay bar (40_shop_game) */}
      <View style={styles.payDock}>
        <View>
          <Text style={styles.payDockLabel}>{tUI.totalBill}</Text>
          <Text style={styles.payDockTotal}>₹{formatPrice(cartTotal)}</Text>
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

      {/* Success Modal */}
      <Modal visible={successModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.successBox}>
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

const baseStyles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: 'transparent' },
  container: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 20 },
  missionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1.5, borderColor: '#FFFFFF',
    borderRadius: 28,
    paddingVertical: 12,
    paddingLeft: 18,
    paddingRight: 12,
    marginBottom: 14,
    gap: 12,
    ...cloudShadow.card,
  },
  missionArtBubble: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: cloudColors.peachTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missionEmoji: { fontSize: 36 },
  missionTextCol: { flex: 1, minWidth: 0 },
  missionTitle: { fontSize: 18, lineHeight: 26, ...cloudFont('extrabold'), color: cloudColors.navy },
  missionSubtitle: { fontSize: 14, lineHeight: 20, ...cloudFont('medium'), color: cloudColors.grey, marginTop: 3 },
  sectionHeading: { fontSize: 15, letterSpacing: 0.4, ...cloudFont('bold'), color: cloudColors.grey, marginBottom: 10, marginLeft: 4 },
  shelfGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '2.2%', rowGap: 10, marginBottom: 22 },
  itemCard: {
    width: '31.7%',
    borderRadius: 24,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  item3DImage: { width: 62, height: 62, marginBottom: 2 },
  itemEmoji: { fontSize: 46, marginBottom: 6 },
  itemName: { fontSize: 15, lineHeight: 22, textAlign: 'center', ...cloudFont('extrabold'), color: cloudColors.navy },
  itemPricePill: {
    backgroundColor: cloudColors.navy,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 3,
    marginTop: 2,
    marginBottom: 6,
  },
  itemPriceBadge: { fontSize: 14, ...cloudFont('extrabold'), color: '#FFFFFF' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.92)',
    minHeight: 36,
    borderRadius: 18,
  },
  addBtnText: { fontSize: 14, ...cloudFont('extrabold'), color: cloudColors.navy },
  checkoutCard: { gap: 14 },
  cartTray: {
    borderRadius: 26,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#B9B6EE',
    backgroundColor: 'rgba(255,255,255,0.55)',
    padding: 16,
  },
  checkoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  checkoutTitle: { fontSize: 18, ...cloudFont('extrabold'), color: cloudColors.navy },
  cartCountText: {
    fontSize: 14,
    ...cloudFont('bold'),
    color: cloudColors.navy,
    backgroundColor: cloudColors.lav,
    borderRadius: 12,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  emptyCartText: {
    fontSize: 15,
    color: cloudColors.grey,
    ...cloudFont('medium'),
    textAlign: 'center',
    paddingVertical: 14,
  },
  cartItemsList: { gap: 8, marginBottom: 12 },
  cartItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 18,
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 8,
  },
  cartItem3DWrap: { width: 40, height: 40, borderRadius: 14, backgroundColor: cloudColors.peachTint, alignItems: 'center', justifyContent: 'center' },
  cartItem3DImage: { width: 30, height: 30 },
  cartItemIcon: { fontSize: 22 },
  cartItemName: { flex: 1, fontSize: 15, ...cloudFont('bold'), color: cloudColors.navy },
  cartItemPrice: { fontSize: 15, ...cloudFont('extrabold'), color: cloudColors.navy },
  removeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: cloudColors.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtnText: { color: cloudColors.navy, fontSize: 15, ...cloudFont('extrabold') },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  totalLabel: { fontSize: 15, ...cloudFont('bold'), color: cloudColors.grey },
  totalValue: { fontSize: 26, ...cloudFont('extrabold'), color: cloudColors.success },
  cashDrawer: { marginBottom: 6 },
  drawerTitle: { fontSize: 15, letterSpacing: 0.4, ...cloudFont('bold'), color: cloudColors.grey, marginBottom: 10, marginLeft: 4 },
  coinsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginBottom: 12 },
  coinButton: {
    width: '23%',
    minHeight: 92,
    backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1.5, borderColor: '#FFFFFF',
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    ...cloudShadow.small,
  },
  coinSymbol: { fontSize: 18 },
  coinText: { fontSize: 15, ...cloudFont('extrabold'), color: cloudColors.navy },
  paidStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1.5, borderColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 16,
    minHeight: 52,
  },
  paidLabel: { fontSize: 15, ...cloudFont('bold'), color: cloudColors.grey },
  paidAmount: { fontSize: 19, ...cloudFont('extrabold'), color: cloudColors.success },
  clearCoinsBtn: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 22, backgroundColor: cloudColors.lav },
  clearCoinsText: { fontSize: 15, color: cloudColors.navy, ...cloudFont('bold') },
  payDock: {
    flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14,
    width: '100%', maxWidth: 880, alignSelf: 'center',
  },
  payDockLabel: { fontSize: 13, lineHeight: 19, ...cloudFont('semibold'), color: cloudColors.grey },
  payDockTotal: { fontSize: 22, lineHeight: 30, ...cloudFont('extrabold'), color: cloudColors.navy },
  payButton: { flex: 1, backgroundColor: cloudColors.peach, borderRadius: 30, minHeight: 60, ...cloudShadow.peach, justifyContent: 'center', alignItems: 'center' },
  payButtonDisabled: { opacity: 0.5 },
  payButtonText: { color: cloudColors.navy, fontSize: 18, ...cloudFont('extrabold') },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(31,35,64,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  successBox: {
    backgroundColor: '#F7F5FF',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderRadius: 38,
    padding: 24,
    alignItems: 'center',
    maxWidth: 360,
    width: '100%',
    ...cloudShadow.popup,
  },
  successEmoji: { fontSize: 48, marginBottom: 12 },
  successTitle: { fontSize: 26, ...cloudFont('extrabold'), color: cloudColors.navy, textAlign: 'center', marginBottom: 4 },
  successDesc: {
    fontSize: 16,
    lineHeight: 23,
    ...cloudFont('medium'),
    color: cloudColors.grey,
    textAlign: 'center',
    marginBottom: 12,
  },
  rewardText: {
    fontSize: 18,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    backgroundColor: cloudColors.sun,
    borderRadius: 20,
    overflow: 'hidden',
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginBottom: 20,
  },
  nextShoppingBtn: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cloudColors.peach,
    minHeight: 56,
    borderRadius: 28,
    ...cloudShadow.peach,
  },
  nextShoppingText: { color: cloudColors.navy, fontSize: 17, ...cloudFont('extrabold') },
});
