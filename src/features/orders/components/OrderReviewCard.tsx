import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { OrderRecord, submitOrderReview } from '@/features/orders/orderService';
import { useResponsive } from '@/hooks/useResponsive';
import { formatShortDate } from '@/utils/helpers';

interface OrderReviewCardProps {
  order: OrderRecord;
  onReviewSaved: (updated: OrderRecord) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent Experience',
};

export function OrderReviewCard({
  order,
  onReviewSaved,
}: OrderReviewCardProps) {
  const fontsLoaded = useAppFonts();
  const { isCompactPhone } = useResponsive();
  const hasSavedRating = typeof order.rating === 'number' && order.rating >= 1;

  const [rating, setRating] = useState<number>(order.rating ?? 0);
  const [reviewText, setReviewText] = useState<string>(order.review || '');
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const handleSave = async () => {
    if (rating < 1 || rating > 5) {
      setErrorMsg('Please tap 1 to 5 stars to give your rating.');
      return;
    }

    setErrorMsg('');
    setSaving(true);
    const res = await submitOrderReview(order.id, {
      rating,
      review: reviewText,
    });
    setSaving(false);

    if (!res.ok || !res.order) {
      setErrorMsg(res.error || 'Could not save your rating and review.');
      return;
    }

    onReviewSaved(res.order);
  };

  if (hasSavedRating) {
    return (
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.titleWrap}>
            <Text
              style={[
                styles.heading,
                { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
              ]}
            >
              Your Rating & Review
            </Text>
            {order.reviewedAt ? (
              <Text
                style={[
                  styles.meta,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                ]}
              >
                Saved on {formatShortDate(order.reviewedAt)}
              </Text>
            ) : null}
          </View>
          <View style={styles.savedBadge}>
            <Ionicons name="lock-closed" size={13} color={Colors.primary} />
            <Text
              style={[
                styles.savedBadgeText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
              ]}
            >
              Permanently Saved
            </Text>
          </View>
        </View>

        <View style={styles.savedStarsRow}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Ionicons
              key={star}
              name={star <= (order.rating || 0) ? 'star' : 'star-outline'}
              size={24}
              color={
                star <= (order.rating || 0) ? Colors.goldWarm : Colors.border
              }
            />
          ))}
          <Text
            style={[
              styles.ratingCaption,
              { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
            ]}
          >
            {RATING_LABELS[order.rating || 5]} ({order.rating}/5)
          </Text>
        </View>

        {order.review ? (
          <View style={styles.savedCommentBox}>
            <Text
              style={[
                styles.savedComment,
                { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
              ]}
            >
              “{order.review}”
            </Text>
          </View>
        ) : (
          <Text
            style={[
              styles.meta,
              { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
            ]}
          >
            You rated this order {order.rating} out of 5 stars.
          </Text>
        )}

        <View style={styles.permanentNoteRow}>
          <Ionicons name="checkmark-circle" size={15} color={Colors.primary} />
          <Text
            style={[
              styles.permanentNoteText,
              { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
            ]}
          >
            Saved permanently to your order history and product reviews.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text
        style={[
          styles.heading,
          { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
        ]}
      >
        Rate & Review Your Order
      </Text>
      <Text
        style={[
          styles.meta,
          { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
        ]}
      >
        Share your rating & review — once submitted, it will be saved permanently.
      </Text>

      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= rating;
          return (
            <Pressable
              key={star}
              onPress={() => {
                setRating(star);
                setErrorMsg('');
              }}
              hitSlop={6}
              style={({ pressed }) => [
                styles.starBtn,
                isCompactPhone && { height: 42 },
                active && styles.starBtnActive,
                pressed && { transform: [{ scale: 0.94 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Rate ${star} star${star === 1 ? '' : 's'}`}
            >
              <Ionicons
                name={active ? 'star' : 'star-outline'}
                size={isCompactPhone ? 24 : 28}
                color={active ? Colors.goldWarm : Colors.sage}
              />
            </Pressable>
          );
        })}
      </View>

      {rating > 0 ? (
        <Text
          style={[
            styles.selectedHint,
            { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
          ]}
        >
          {RATING_LABELS[rating]} ({rating}/5)
        </Text>
      ) : null}

      <TextInput
        value={reviewText}
        onChangeText={setReviewText}
        placeholder="Write your review about quality, packaging or delivery (optional)..."
        placeholderTextColor={Colors.textMuted}
        multiline
        maxLength={1000}
        textAlignVertical="top"
        style={[
          styles.input,
          { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
        ]}
      />

      {errorMsg ? (
        <Text
          style={[
            styles.errorText,
            { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
          ]}
        >
          {errorMsg}
        </Text>
      ) : null}

      <Button
        label="Save Rating & Review"
        icon="star-outline"
        loading={saving}
        onPress={handleSave}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  titleWrap: {
    flex: 1,
    gap: 2,
  },
  heading: {
    color: Colors.textPrimary,
    fontSize: 19,
  },
  meta: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  savedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  savedBadgeText: {
    color: Colors.primary,
    fontSize: 12,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: 8,
  },
  starBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starBtnActive: {
    backgroundColor: '#FFFBEB',
    borderColor: Colors.goldWarm,
  },
  selectedHint: {
    color: Colors.primary,
    fontSize: 13,
  },
  savedStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  ratingCaption: {
    color: Colors.textPrimary,
    fontSize: 13.5,
    marginLeft: 6,
  },
  savedCommentBox: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  savedComment: {
    color: Colors.textPrimary,
    fontSize: 14,
    lineHeight: 20,
  },
  permanentNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 2,
  },
  permanentNoteText: {
    color: Colors.primary,
    fontSize: 12.5,
    flex: 1,
  },
  input: {
    minHeight: 88,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    padding: 12,
    color: Colors.textPrimary,
    fontSize: 14,
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
  },
});
