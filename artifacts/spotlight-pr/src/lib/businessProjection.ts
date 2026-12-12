// Keep in sync with the database column grants. Never ask for all columns:
// legacy contact and billing fields are for trusted server code only.
export const BUSINESS_SELECT = "id,name,slug,description,category_id,municipality,address,phone,email,website,latitude,longitude,logo_url,cover_url,status,featured,average_rating,review_count,created_at,updated_at,hours,social_links,menu_title,menu_url,special_offer,is_claimed,page_views,website_clicks,maps_clicks,phone_clicks,is_premium,source,categories(name),business_verifications(verified_at)";
