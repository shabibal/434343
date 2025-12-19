// ========== Supabase Configuration ==========
const WEBAIDEA_SUPABASE_URL = 'https://teplbwwhawnirulmbpyd.supabase.co';
const WEBAIDEA_SUPABASE_KEY = 'sb_publishable_pKHbbzYnwfAaoXDmDH_Ctg_iKTiP6zf';

// Global variables
let currentUser = null;
let isAdminLoggedIn = false;
let isMerchantLoggedIn = false;
let products = [];
let uploadedImages = [];
let adminProducts = [];
let allUsers = [];
let wishlist = [];
let offers = [];
let reviews = [];
let blogs = [];

// ========== Initialize on Load ==========
window.addEventListener('DOMContentLoaded', async function() {
    console.log('🚀 ويب أيديا مع Supabase - متصل!');
    
    // Setup event listeners first
    setupEventListeners();
    
    // Initialize Supabase client
    initializeSupabase();
    
    // Check if user is logged in
    const savedUser = localStorage.getItem('webaidea_currentUser');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        isAdminLoggedIn = currentUser.type === 'admin';
        isMerchantLoggedIn = currentUser.type === 'merchant';
        updateUI();
        
        // Load wishlist
        loadWishlist();
    }
    
    // Load initial data
    await loadProducts();
    await loadBlogs();
    await loadOffers();
    await loadReviews();
    
    // إضافة هذا الكود هنا للتحقق من وجود الجدول
    const tableExists = await checkTableExists();
    if (!tableExists) {
        setTimeout(() => {
            addCreateTableButton();
        }, 1000);
    }
    
    // Auto-check table every 5 seconds
    setInterval(async () => {
        const exists = await checkTableExists();
        if (!exists) {
            addCreateTableButton();
        } else {
            const btn = document.getElementById('createTableBtn');
            if (btn) btn.style.display = 'none';
        }
    }, 5000);
    
    // Initialize AI assistant
    initializeAIAssistant();
});

// ========== Initialize Supabase Client ==========
function initializeSupabase() {
    try {
        if (window.webaideaSupabase) {
            console.log('✅ Supabase client already initialized');
            return window.webaideaSupabase;
        }
        
        window.webaideaSupabase = window.supabase.createClient(WEBAIDEA_SUPABASE_URL, WEBAIDEA_SUPABASE_KEY);
        console.log('✅ تم تهيئة Supabase بنجاح');
        return window.webaideaSupabase;
    } catch (error) {
        console.error('❌ خطأ في تهيئة Supabase:', error);
        return null;
    }
}

// ========== Check if Table Exists ==========
async function checkTableExists() {
    try {
        if (!window.webaideaSupabase) {
            console.log('⚠️ Supabase client not initialized');
            return false;
        }
        
        const { data, error } = await window.webaideaSupabase
            .from('products')
            .select('id')
            .limit(1);
        
        if (error) {
            if (error.message.includes('does not exist') || 
                error.message.includes('relation') || 
                error.message.includes('جدول')) {
                console.log('📭 جدول المنتجات غير موجود');
                return false;
            }
            return false;
        }
        
        console.log('✅ جدول المنتجات موجود');
        return true;
        
    } catch (error) {
        console.error('❌ خطأ في التحقق من الجدول:', error);
        return false;
    }
}

// ========== Load Products ==========
async function loadProducts() {
    try {
        console.log('🔄 جاري تحميل المنتجات من Supabase...');
        
        if (!window.webaideaSupabase) {
            console.log('⚠️ يستخدم بيانات تجريبية (Supabase غير متصل)');
            products = getSampleProducts();
            renderProducts();
            showNotification('⚠️ يستخدم بيانات تجريبية (Supabase غير متصل)', 'warning');
            return;
        }
        
        const { data, error } = await window.webaideaSupabase
            .from('products')
            .select('*')
            .order('created_at', { ascending: false });
        
        if (error) {
            if (error.message.includes('does not exist')) {
                console.log('📭 جدول المنتجات غير موجود - سيتم استخدام بيانات تجريبية');
                products = getSampleProducts();
                renderProducts();
                showNotification('⚠️ يستخدم بيانات تجريبية (الجداول غير موجودة)', 'warning');
                return;
            }
            throw error;
        }
        
        products = data || [];
        adminProducts = [...products];
        
        // Check for local backup
        const localBackup = localStorage.getItem('webaidea_products_backup');
        if (localBackup) {
            const backupProducts = JSON.parse(localBackup);
            products = [...backupProducts, ...products.filter(p => !backupProducts.some(bp => bp.id === p.id))];
            adminProducts = [...products];
        }
        
        // Render products
        renderProducts();
        
        console.log(`✅ تم تحميل ${products.length} منتج`);
        
    } catch (error) {
        console.error('❌ خطأ في تحميل المنتجات:', error);
        products = getSampleProducts();
        adminProducts = [...products];
        renderProducts();
        showNotification('❌ فشل تحميل المنتجات - استخدام بيانات تجريبية', 'error');
    }
}

// ========== Render Products ==========
function renderProducts() {
    const featuredContainer = document.getElementById('featuredProductsContainerMain');
    const regularContainer = document.getElementById('productsContainer');
    
    if (!featuredContainer || !regularContainer) return;
    
    featuredContainer.innerHTML = '';
    regularContainer.innerHTML = '';
    
    if (products.length === 0) {
        featuredContainer.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 3rem; color: #666;">
                <i class="fas fa-box-open" style="font-size: 4rem; margin-bottom: 1rem; color: #ccc;"></i>
                <h3>لا توجد منتجات حالياً</h3>
                <p>كن أول من يعرض منتجاتك على المنصة!</p>
                ${!currentUser ? `
                    <a href="javascript:void(0);" class="btn btn-primary" onclick="openAuthModal()" style="margin-top: 1rem;">
                        <i class="fas fa-user-plus"></i> سجل الآن لعرض منتجاتك
                    </a>
                ` : ''}
            </div>
        `;
        return;
    }
    
    // تطبيق العروض على المنتجات
    applyOffersToProducts();
    
    // فرز المنتجات: المميزة أولاً
    const sortedProducts = [...products].sort((a, b) => {
        if (a.featured && !b.featured) return -1;
        if (!a.featured && b.featured) return 1;
        return 0;
    });
    
    // عرض المنتجات المميزة في القسم العلوي
    const featuredProducts = sortedProducts.filter(p => p.featured);
    const regularProducts = sortedProducts.filter(p => !p.featured);
    
    // عرض المنتجات المميزة
    featuredProducts.forEach(product => {
        const card = createProductCard(product, true);
        featuredContainer.appendChild(card);
    });
    
    // إذا لم يكن هناك منتجات مميزة، إظهار رسالة
    if (featuredProducts.length === 0) {
        featuredContainer.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 2rem; color: #666;">
                <i class="fas fa-crown" style="font-size: 3rem; margin-bottom: 1rem; color: #ccc;"></i>
                <h3>لا توجد إعلانات مميزة حالياً</h3>
                <p>يتم عرض الإعلانات المميزة هنا</p>
            </div>
        `;
    }
    
    // عرض المنتجات العادية
    regularProducts.forEach(product => {
        const card = createProductCard(product, false);
        regularContainer.appendChild(card);
    });
    
    // تحديث عدد المنتجات في المفضلة
    updateWishlistCount();
}

// ========== Create Product Card ==========
function createProductCard(product, isFeatured) {
    const card = document.createElement('div');
    card.className = 'product-card';
    card.dataset.productId = product.id;
    
    // Featured badge
    let badgesHTML = '';
    if (product.featured) {
        badgesHTML += `<div class="special-badge"><i class="fas fa-crown"></i> مميز</div>`;
    }
    
    // Discount badge
    if (product.discount && product.discount > 0) {
        badgesHTML += `
            <div class="special-badge" style="background: #ff4757; top: ${product.featured ? '45px' : '10px'};">
                <i class="fas fa-percentage"></i> خصم ${product.discount}%
            </div>
        `;
    }
    
    // Sync status badge
    if (product.source === 'local') {
        badgesHTML += `
            <div class="special-badge" style="top: ${product.featured ? (product.discount ? '80px' : '45px') : (product.discount ? '45px' : '10px')}; background: #ff9800;">
                <i class="fas fa-laptop-house"></i> محلي
            </div>
        `;
    }
    
    card.innerHTML = badgesHTML;
    
    // Wishlist button
    const isInWishlist = wishlist.some(item => item.id === product.id);
    card.innerHTML += `
        <button class="wishlist-btn ${isInWishlist ? 'active' : ''}" onclick="toggleWishlist(${product.id})">
            <i class="fas fa-heart"></i>
        </button>
    `;
    
    // Calculate final price with discount
    let priceHTML = '';
    if (product.discount && product.discount > 0) {
        const discountAmount = (product.price * product.discount) / 100;
        const finalPrice = product.price - discountAmount;
        priceHTML = `
            <div class="product-price">
                <span class="original-price">${product.price} ريال</span>
                ${finalPrice.toFixed(2)} ريال
            </div>
        `;
    } else {
        priceHTML = `<div class="product-price">${product.price || 0} ريال</div>`;
    }
    
    // Get average rating
    const productReviews = reviews.filter(r => r.product_id === product.id);
    const avgRating = productReviews.length > 0 
        ? (productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length).toFixed(1)
        : 0;
    
    card.innerHTML += `
        <div class="product-image">
            <img src="${product.image_url || 'https://via.placeholder.com/300x200?text=No+Image'}" 
                 alt="${product.title || 'منتج'}" 
                 loading="lazy"
                 onerror="this.src='https://via.placeholder.com/300x200?text=Error+Loading'">
        </div>
        <div class="product-info">
            <h3 class="product-title">${product.title || 'بدون عنوان'}</h3>
            <div class="rating-stars">
                ${getStarRating(avgRating)}
                <span class="rating-count">(${productReviews.length})</span>
            </div>
            <p class="product-description">
                ${(product.description || '').substring(0, 80)}${product.description && product.description.length > 80 ? '...' : ''}
            </p>
            <div class="product-meta">
                <div>
                    ${priceHTML}
                    <div class="product-merchant">
                        <i class="fas fa-user"></i> ${product.merchant_id || 'تاجر'}
                    </div>
                </div>
                <div class="product-date" style="font-size: 0.8rem; color: #666;">
                    <i class="fas fa-calendar"></i> ${product.created_at ? product.created_at.split('T')[0] : ''}
                </div>
            </div>
            <button class="view-btn" onclick="showProductDetail(${product.id})">
                <i class="fas fa-eye"></i> عرض التفاصيل
            </button>
        </div>
    `;
    return card;
}

// ========== Get Star Rating HTML ==========
function getStarRating(rating) {
    let stars = '';
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    
    for (let i = 1; i <= 5; i++) {
        if (i <= fullStars) {
            stars += '<i class="fas fa-star"></i>';
        } else if (i === fullStars + 1 && hasHalfStar) {
            stars += '<i class="fas fa-star-half-alt"></i>';
        } else {
            stars += '<i class="far fa-star"></i>';
        }
    }
    return stars;
}

// ========== Sample Products (Fallback) ==========
function getSampleProducts() {
    return [
        {
            id: 1,
            title: "ساعة ذكية جديدة",
            description: "ساعة ذكية بشاشة AMOLED ومقاومة للماء، تدعم الاتصال الهاتفي",
            price: 199,
            image_url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&q=80",
            merchant_id: "ahmed@example.com",
            contact: "+968 1234 5678",
            featured: true,
            created_at: new Date().toISOString(),
            source: 'sample'
        },
        {
            id: 2,
            title: "سماعات بلوتوث عالية الجودة",
            description: "سماعات لاسلكية بتقنية إلغاء الضوضاء، بطارية تدعم 20 ساعة",
            price: 149,
            image_url: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&q=80",
            merchant_id: "sara@example.com",
            contact: "+968 9876 5432",
            featured: false,
            created_at: new Date().toISOString(),
            source: 'sample'
        }
    ];
}

// ========== Wishlist System ==========
function loadWishlist() {
    const savedWishlist = localStorage.getItem('webaidea_wishlist');
    if (savedWishlist) {
        wishlist = JSON.parse(savedWishlist);
        updateWishlistCount();
    }
}

function toggleWishlist(productId) {
    const product = products.find(p => p.id == productId);
    if (!product) return;
    
    const index = wishlist.findIndex(item => item.id == productId);
    
    if (index === -1) {
        // Add to wishlist
        wishlist.push(product);
        showNotification('✅ تمت إضافة المنتج إلى المفضلة', 'success');
    } else {
        // Remove from wishlist
        wishlist.splice(index, 1);
        showNotification('✅ تمت إزالة المنتج من المفضلة', 'success');
    }
    
    // Save to localStorage
    localStorage.setItem('webaidea_wishlist', JSON.stringify(wishlist));
    
    // Update UI
    updateWishlistCount();
    updateProductWishlistButton(productId);
    
    // If wishlist modal is open, update it
    if (document.getElementById('wishlistModal').style.display === 'flex') {
        showWishlist();
    }
}

function updateWishlistCount() {
    const countElement = document.getElementById('wishlistCount');
    if (countElement) {
        if (wishlist.length > 0) {
            countElement.textContent = wishlist.length;
            countElement.style.display = 'flex';
        } else {
            countElement.style.display = 'none';
        }
    }
}

function updateProductWishlistButton(productId) {
    const productCard = document.querySelector(`.product-card[data-product-id="${productId}"]`);
    if (productCard) {
        const wishlistBtn = productCard.querySelector('.wishlist-btn');
        const isInWishlist = wishlist.some(item => item.id == productId);
        
        if (wishlistBtn) {
            if (isInWishlist) {
                wishlistBtn.classList.add('active');
            } else {
                wishlistBtn.classList.remove('active');
            }
        }
    }
}

function showWishlist() {
    const modal = document.getElementById('wishlistModal');
    const container = document.getElementById('wishlistContainer');
    
    if (!modal || !container) return;
    
    if (wishlist.length === 0) {
        container.innerHTML = `
            <div class="empty-wishlist">
                <i class="fas fa-heart" style="font-size: 4rem; margin-bottom: 1rem; color: #ccc;"></i>
                <h3>قائمة المفضلة فارغة</h3>
                <p>اضغط على زر القلب في أي منتج لإضافته إلى المفضلة</p>
                <button class="btn btn-primary" onclick="closeWishlist()" style="margin-top: 1rem;">
                    استمرار التسوق
                </button>
            </div>
        `;
    } else {
        container.innerHTML = '';
        wishlist.forEach(product => {
            const card = document.createElement('div');
            card.className = 'product-card';
            card.innerHTML = `
                <button class="wishlist-btn active" onclick="toggleWishlist(${product.id})">
                    <i class="fas fa-heart"></i>
                </button>
                <div class="product-image">
                    <img src="${product.image_url}" alt="${product.title}">
                </div>
                <div class="product-info">
                    <h3 class="product-title">${product.title}</h3>
                    <div class="product-price">${product.price} ريال</div>
                    <button class="view-btn" onclick="showProductDetail(${product.id}); closeWishlist();">
                        <i class="fas fa-eye"></i> عرض التفاصيل
                    </button>
                    <button class="view-btn" onclick="removeFromWishlist(${product.id})" style="margin-top: 0.5rem; background: #ff4757; color: white;">
                        <i class="fas fa-trash"></i> حذف
                    </button>
                </div>
            `;
            container.appendChild(card);
        });
    }
    
    modal.style.display = 'flex';
}

function closeWishlist() {
    document.getElementById('wishlistModal').style.display = 'none';
}

function removeFromWishlist(productId) {
    wishlist = wishlist.filter(item => item.id != productId);
    localStorage.setItem('webaidea_wishlist', JSON.stringify(wishlist));
    updateWishlistCount();
    showWishlist();
    showNotification('✅ تم حذف المنتج من المفضلة', 'success');
}

// ========== Rating and Reviews System ==========
async function loadReviews() {
    try {
        const savedReviews = localStorage.getItem('webaidea_reviews');
        if (savedReviews) {
            reviews = JSON.parse(savedReviews);
        }
        
        // Load from Supabase if available
        if (window.webaideaSupabase) {
            const { data, error } = await window.webaideaSupabase
                .from('reviews')
                .select('*');
            
            if (!error && data) {
                reviews = data;
            }
        }
    } catch (error) {
        console.error('❌ خطأ في تحميل التقييمات:', error);
    }
}

function submitReview(productId, rating, comment, categories = {}) {
    if (!currentUser) {
        showNotification('❌ يجب تسجيل الدخول لتقييم المنتج', 'error');
        return;
    }
    
    const review = {
        id: Date.now(),
        product_id: productId,
        user_id: currentUser.email,
        user_name: currentUser.name,
        rating: rating,
        comment: comment,
        categories: categories,
        created_at: new Date().toISOString()
    };
    
    reviews.push(review);
    localStorage.setItem('webaidea_reviews', JSON.stringify(reviews));
    
    // Save to Supabase if available
    if (window.webaideaSupabase) {
        window.webaideaSupabase
            .from('reviews')
            .insert([review])
            .then(({ error }) => {
                if (error) console.error('❌ خطأ في حفظ التقييم:', error);
            });
    }
    
    showNotification('✅ شكراً لتقييمك للمنتج!', 'success');
    
    // Update product display
    renderProducts();
    
    // If in merchant panel, update reviews
    if (document.getElementById('merchantPanel').style.display === 'block') {
        loadMerchantReviews();
    }
}

// ========== Offers and Discounts System ==========
async function loadOffers() {
    try {
        const savedOffers = localStorage.getItem('webaidea_offers');
        if (savedOffers) {
            offers = JSON.parse(savedOffers);
        }
        
        // Apply offers to products
        applyOffersToProducts();
    } catch (error) {
        console.error('❌ خطأ في تحميل العروض:', error);
    }
}

function applyOffersToProducts() {
    products.forEach(product => {
        // Reset discount
        delete product.discount;
        
        // Find active offers for this product
        const activeOffers = offers.filter(offer => {
            if (!offer.active) return false;
            if (offer.end_date && new Date(offer.end_date) < new Date()) return false;
            
            // Check if product is included in offer
            if (offer.products && offer.products.length > 0) {
                return offer.products.includes(product.id.toString());
            }
            
            // Merchant-specific offers
            if (offer.merchant_id && offer.merchant_id === product.merchant_id) {
                return true;
            }
            
            return false;
        });
        
        // Apply the highest discount
        if (activeOffers.length > 0) {
            const highestDiscount = Math.max(...activeOffers.map(o => o.value));
            product.discount = highestDiscount;
        }
    });
}

function openOffersModal() {
    const modal = document.getElementById('offersModal');
    const container = document.getElementById('offersContainer');
    
    if (!modal || !container) return;
    
    const activeOffers = offers.filter(offer => 
        offer.active && (!offer.end_date || new Date(offer.end_date) >= new Date())
    );
    
    if (activeOffers.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 3rem; color: #666;">
                <i class="fas fa-tag" style="font-size: 3rem; margin-bottom: 1rem; color: #ccc;"></i>
                <h3>لا توجد عروض نشطة حالياً</h3>
                <p>تابعنا للاطلاع على أحدث العروض والخصومات</p>
            </div>
        `;
    } else {
        container.innerHTML = '';
        activeOffers.forEach(offer => {
            const offerElement = document.createElement('div');
            offerElement.className = 'offer-card';
            
            const offerTypeText = offer.type === 'percentage' ? 'خصم %' : 
                                offer.type === 'fixed' ? 'خصم ثابت' : 'عرض مجموعة';
            
            offerElement.innerHTML = `
                <div class="offer-info">
                    <h4>${offer.name}</h4>
                    <div class="offer-details">
                        <span class="offer-detail">${offerTypeText}</span>
                        <span class="offer-detail">${offer.value} ${offer.type === 'percentage' ? '%' : 'ريال'}</span>
                        ${offer.code ? `<span class="offer-detail">الكود: ${offer.code}</span>` : ''}
                        ${offer.end_date ? `<span class="offer-detail">ينتهي: ${offer.end_date.split('T')[0]}</span>` : ''}
                    </div>
                </div>
                ${currentUser && (currentUser.type === 'admin' || currentUser.email === offer.merchant_id) ? `
                    <div class="action-buttons">
                        <button class="action-btn btn-remove" onclick="deleteOffer(${offer.id})">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                ` : ''}
            `;
            
            container.appendChild(offerElement);
        });
    }
    
    modal.style.display = 'flex';
}

function closeOffersModal() {
    document.getElementById('offersModal').style.display = 'none';
}

function openAddOfferModal() {
    if (!currentUser || !(currentUser.type === 'admin' || currentUser.type === 'merchant')) {
        showNotification('❌ يجب أن تكون تاجراً أو مديراً لإضافة عروض', 'error');
        return;
    }
    
    const modal = document.createElement('div');
    modal.id = 'addOfferModal';
    modal.style.cssText = `
        position: fixed;
        top: 0; right: 0;
        width: 100%; height: 100%;
        background: rgba(0,0,0,0.7);
        z-index: 2000;
        display: flex;
        align-items: center;
        justify-content: center;
        backdrop-filter: blur(5px);
    `;
    
    // Get merchant's products if applicable
    const merchantProducts = currentUser.type === 'merchant' 
        ? products.filter(p => p.merchant_id === currentUser.email)
        : [];
    
    modal.innerHTML = `
        <div style="background: white; padding: 2rem; border-radius: 12px; width: 90%; max-width: 500px; max-height: 90vh; overflow-y: auto;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
                <h2 style="margin: 0; color: #333;">
                    <i class="fas fa-tag"></i> إضافة عرض جديد
                </h2>
                <span onclick="closeAddOfferModal()" style="font-size: 1.5rem; cursor: pointer; color: #666;">&times;</span>
            </div>
            
            <form id="addOfferForm" onsubmit="handleAddOffer(event)">
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">اسم العرض *</label>
                    <input type="text" id="offerName" required style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;" placeholder="مثال: خصم الصيف">
                </div>
                
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">نوع العرض *</label>
                    <select id="offerType" required style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;">
                        <option value="">اختر نوع العرض</option>
                        <option value="percentage">نسبة مئوية</option>
                        <option value="fixed">مبلغ ثابت</option>
                    </select>
                </div>
                
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">قيمة العرض *</label>
                    <input type="number" id="offerValue" required min="1" style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;" placeholder="مثال: 30">
                </div>
                
                ${currentUser.type === 'merchant' && merchantProducts.length > 0 ? `
                    <div style="margin-bottom: 1.5rem;">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">المنتجات المشمولة</label>
                        <select id="offerProducts" multiple style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px; height: 120px;">
                            ${merchantProducts.map(p => `<option value="${p.id}">${p.title} - ${p.price} ريال</option>`).join('')}
                        </select>
                        <p style="color: #666; font-size: 0.9rem; margin-top: 0.5rem;">
                            <i class="fas fa-info-circle"></i> اضغط مع الاستمرار على Ctrl لاختيار أكثر من منتج
                        </p>
                    </div>
                ` : ''}
                
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">تاريخ النهاية (اختياري)</label>
                    <input type="date" id="offerEndDate" style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;">
                </div>
                
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">كود الخصم (اختياري)</label>
                    <input type="text" id="offerCode" style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;" placeholder="مثال: SUMMER2024">
                </div>
                
                <button type="submit" style="background: linear-gradient(135deg, #4361ee, #3a0ca3); color: white; width: 100%; padding: 1rem; border-radius: 8px; border: none; font-weight: 600; cursor: pointer;">
                    <i class="fas fa-tag"></i> إضافة العرض
                </button>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
}

function closeAddOfferModal() {
    const modal = document.getElementById('addOfferModal');
    if (modal) modal.remove();
}

function handleAddOffer(event) {
    event.preventDefault();
    
    const name = document.getElementById('offerName').value.trim();
    const type = document.getElementById('offerType').value;
    const value = parseFloat(document.getElementById('offerValue').value);
    const endDate = document.getElementById('offerEndDate').value;
    const code = document.getElementById('offerCode').value.trim();
    const productsSelect = document.getElementById('offerProducts');
    
    if (!name || !type || !value) {
        showNotification('❌ يرجى ملء جميع الحقول المطلوبة', 'error');
        return;
    }
    
    const selectedProducts = productsSelect ? 
        Array.from(productsSelect.selectedOptions).map(option => option.value) : 
        [];
    
    const offer = {
        id: Date.now(),
        name: name,
        type: type,
        value: value,
        products: selectedProducts,
        merchant_id: currentUser.email,
        active: true,
        start_date: new Date().toISOString(),
        end_date: endDate || null,
        code: code || null,
        created_at: new Date().toISOString()
    };
    
    offers.push(offer);
    localStorage.setItem('webaidea_offers', JSON.stringify(offers));
    
    // Apply offers to products
    applyOffersToProducts();
    
    // Re-render products
    renderProducts();
    
    closeAddOfferModal();
    showNotification('✅ تم إضافة العرض بنجاح', 'success');
    
    // Refresh offers display if open
    if (document.getElementById('offersModal').style.display === 'flex') {
        openOffersModal();
    }
}

function deleteOffer(offerId) {
    if (!confirm('هل تريد حذف هذا العرض؟')) return;
    
    offers = offers.filter(offer => offer.id != offerId);
    localStorage.setItem('webaidea_offers', JSON.stringify(offers));
    
    // Re-apply offers
    applyOffersToProducts();
    renderProducts();
    
    showNotification('✅ تم حذف العرض بنجاح', 'success');
    
    // Refresh offers display
    openOffersModal();
}

// ========== Blog System ==========
async function loadBlogs() {
    try {
        blogs = [
            {
                id: 1,
                title: "10 نصائح لزيادة مبيعات متجرك الإلكتروني",
                excerpt: "تعرف على أهم الاستراتيجيات لتحسين مبيعات متجرك الإلكتروني وجذب المزيد من العملاء.",
                image: "https://images.unsplash.com/photo-1559136555-9303baea8ebd?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&q=80",
                author: "فريق ويب أيديا",
                date: "2024-01-15",
                category: "نصائح تسويقية"
            },
            {
                id: 2,
                title: "كيف تختار أفضل منتج للعرض في متجرك؟",
                excerpt: "دليل شامل لاختيار المنتجات المناسبة لمتجرك الإلكتروني وتحقيق أعلى ربحية.",
                image: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&q=80",
                author: "فريق ويب أيديا",
                date: "2024-01-10",
                category: "إدارة المنتجات"
            },
            {
                id: 3,
                title: "أهم اتجاهات التجارة الإلكترونية في 2024",
                excerpt: "استكشف أحدث اتجاهات التجارة الإلكترونية وكيفية الاستفادة منها في تطوير أعمالك.",
                image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&q=80",
                author: "فريق ويب أيديا",
                date: "2024-01-05",
                category: "اتجاهات تقنية"
            },
            {
                id: 4,
                title: "كيفية تحسين صور المنتجات لجذب العملاء",
                excerpt: "نصائح عملية لالتقاط صور احترافية لمنتجاتك تزيد من معدل التحويل والمبيعات.",
                image: "https://images.unsplash.com/photo-1498049794561-7780e7231661?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&q=80",
                author: "فريق ويب أيديا",
                date: "2023-12-28",
                category: "تصوير المنتجات"
            }
        ];
        
        renderBlogs();
    } catch (error) {
        console.error('❌ خطأ في تحميل المدونة:', error);
    }
}

function renderBlogs() {
    const container = document.getElementById('blogContainer');
    if (!container) return;
    
    container.innerHTML = '';
    
    blogs.forEach(blog => {
        const card = document.createElement('div');
        card.className = 'blog-card';
        card.innerHTML = `
            <div class="blog-image">
                <img src="${blog.image}" alt="${blog.title}">
            </div>
            <div class="blog-content">
                <span style="background: #4361ee; color: white; padding: 0.3rem 0.8rem; border-radius: 20px; font-size: 0.8rem; margin-bottom: 1rem; display: inline-block;">
                    ${blog.category}
                </span>
                <h3>${blog.title}</h3>
                <div class="blog-meta">
                    <span><i class="fas fa-user"></i> ${blog.author}</span>
                    <span><i class="fas fa-calendar"></i> ${blog.date}</span>
                </div>
                <p class="blog-excerpt">${blog.excerpt}</p>
                <a href="javascript:void(0);" class="view-btn" style="width: auto; margin-top: 0;">
                    <i class="fas fa-book-reader"></i> قراءة المقال
                </a>
            </div>
        `;
        container.appendChild(card);
    });
}

// ========== AI Assistant ==========
function initializeAIAssistant() {
    // Initialize AI chat
    const savedMessages = localStorage.getItem('webaidea_ai_messages');
    if (savedMessages) {
        const messages = JSON.parse(savedMessages);
        const messagesContainer = document.getElementById('aiMessages');
        if (messagesContainer) {
            messagesContainer.innerHTML = '';
            messages.forEach(msg => {
                const messageDiv = document.createElement('div');
                messageDiv.className = `ai-message ${msg.sender}`;
                messageDiv.innerHTML = `<p>${msg.text}</p>`;
                messagesContainer.appendChild(messageDiv);
            });
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }
    }
}

function toggleAIChat() {
    const chat = document.getElementById('aiChat');
    chat.classList.toggle('active');
}

function handleAIKeyPress(event) {
    if (event.key === 'Enter') {
        sendAIMessage();
    }
}

function sendAIMessage() {
    const input = document.getElementById('aiInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    // Add user message
    addAIMessage(message, 'user');
    input.value = '';
    
    // Get AI response
    setTimeout(() => {
        const aiResponse = getAIResponse(message);
        addAIMessage(aiResponse, 'bot');
    }, 1000);
}

function addAIMessage(text, sender) {
    const messagesContainer = document.getElementById('aiMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `ai-message ${sender}`;
    messageDiv.innerHTML = `<p>${text}</p>`;
    messagesContainer.appendChild(messageDiv);
    
    // Save to localStorage
    const savedMessages = localStorage.getItem('webaidea_ai_messages');
    const messages = savedMessages ? JSON.parse(savedMessages) : [];
    messages.push({ text, sender, timestamp: new Date().toISOString() });
    localStorage.setItem('webaidea_ai_messages', JSON.stringify(messages.slice(-20))); // Keep last 20 messages
    
    // Scroll to bottom
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function getAIResponse(message) {
    const lowerMessage = message.toLowerCase();
    
    // Simple AI responses based on keywords
    if (lowerMessage.includes('مرحبا') || lowerMessage.includes('اهلا') || lowerMessage.includes('السلام')) {
        return "مرحباً بك! كيف يمكنني مساعدتك اليوم؟";
    }
    
    if (lowerMessage.includes('منتج') || lowerMessage.includes('سلعة')) {
        return "يمكنني مساعدتك في: 1) نصائح لاختيار المنتجات المناسبة 2) كيفية كتابة وصف جيد 3) تحديد السعر المناسب 4) تحسين صور المنتج";
    }
    
    if (lowerMessage.includes('سعر') || lowerMessage.includes('تكلفة')) {
        return "لحساب السعر المناسب: سعر التكلفة + هامش الربح (20-50%) + مصاريف الشحن + العمولة. أنصح بدراسة أسعار المنافسين.";
    }
    
    if (lowerMessage.includes('تسويق') || lowerMessage.includes('ترويج')) {
        return "نصائح تسويقية: 1) استخدم وسائل التواصل الاجتماعي 2) أنشئ محتوى مفيد 3) قدم عروض ترويجية 4) استخدم الإعلانات الممولة 5) اطلب من العملاء تقييم المنتجات";
    }
    
    if (lowerMessage.includes('مبيعات') || lowerMessage.includes('ربح')) {
        return "لزيادة المبيعات: 1) حسن صور المنتجات 2) اكتب أوصافاً مفصلة 3) قدم خدمة عملاء ممتازة 4) استخدم التقييمات 5) قدم عروضاً موسمية";
    }
    
    if (lowerMessage.includes('مساعدة') || lowerMessage.includes('مساعده')) {
        return "يمكنني مساعدتك في: 1) نصائح تسويقية 2) إدارة المنتجات 3) حساب الأسعار 4) تحسين المبيعات 5) خدمة العملاء";
    }
    
    return "شكراً لسؤالك! أنا مساعد ويب أيديا الذكي، يمكنني تقديم نصائح في: 1) التجارة الإلكترونية 2) التسويق 3) إدارة المنتجات 4) خدمة العملاء. كيف يمكنني مساعدتك بشكل محدد؟";
}

// ========== Merchant Panel Functions ==========
function showMerchantPanel() {
    if (!isMerchantLoggedIn && !isAdminLoggedIn) {
        alert('❌ يجب أن تكون تاجراً للدخول');
        return;
    }
    
    const merchantPanel = document.getElementById('merchantPanel');
    if (!merchantPanel) return;
    
    merchantPanel.style.display = 'block';
    
    // Hide main site sections
    const sectionsToHide = ['.main-image-section', '.hero', '.products-section', '.blog-section', '.how-section', '.footer'];
    sectionsToHide.forEach(selector => {
        const element = document.querySelector(selector);
        if (element) element.style.display = 'none';
    });
    
    // Hide original navbar
    const navbar = document.querySelector('.navbar');
    if (navbar) navbar.style.display = 'none';
    
    // إخفاء أزرار النشر الثابتة
    const postBtn = document.getElementById('merchantPostBtn');
    if (postBtn) postBtn.style.display = 'none';
    
    // تحميل بيانات التاجر
    loadMerchantData();
    
    showNotification('🎉 مرحباً بك في لوحة التاجر', 'success');
}

function loadMerchantData() {
    // Update merchant name
    const merchantNameElement = document.getElementById('merchantName');
    if (merchantNameElement && currentUser) {
        merchantNameElement.textContent = currentUser.name;
    }
    
    // Update merchant stats
    updateMerchantStats();
    
    // Load merchant products
    loadMerchantProducts();
    
    // Load merchant offers
    loadMerchantOffers();
    
    // Load merchant reviews
    loadMerchantReviews();
    
    // Initialize charts
    initializeMerchantCharts();
    
    // Load reports
    loadMerchantReports();
}

function updateMerchantStats() {
    if (!currentUser) return;
    
    const merchantProducts = products.filter(p => p.merchant_id === currentUser.email);
    const merchantReviews = reviews.filter(r => {
        const product = products.find(p => p.id === r.product_id);
        return product && product.merchant_id === currentUser.email;
    });
    
    // Calculate average rating
    const avgRating = merchantReviews.length > 0
        ? (merchantReviews.reduce((sum, r) => sum + r.rating, 0) / merchantReviews.length).toFixed(1)
        : 0;
    
    // Calculate monthly sales (simulated)
    const monthlySales = merchantProducts.length * 500; // Simulated sales
    
    // Calculate revenue (simulated)
    const revenue = merchantProducts.length * 1500; // Simulated revenue
    
    // Update stats
    document.getElementById('merchantTotalProducts').textContent = merchantProducts.length;
    document.getElementById('merchantTotalSales').textContent = monthlySales.toLocaleString();
    document.getElementById('merchantAvgRating').textContent = avgRating;
    document.getElementById('merchantRevenue').textContent = revenue.toLocaleString();
}

function loadMerchantProducts() {
    if (!currentUser) return;
    
    const tableBody = document.getElementById('merchantProductsTableBody');
    if (!tableBody) return;
    
    const merchantProducts = products.filter(p => p.merchant_id === currentUser.email);
    
    tableBody.innerHTML = '';
    
    if (merchantProducts.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 2rem; color: #666;">
                    <i class="fas fa-box-open" style="font-size: 2rem; margin-bottom: 1rem; color: #ccc;"></i>
                    <h4>لا توجد منتجات حالياً</h4>
                    <button class="btn btn-primary" onclick="openMerchantAddProductModal()" style="margin-top: 1rem;">
                        <i class="fas fa-plus"></i> إضافة منتج جديد
                    </button>
                </td>
            </tr>
        `;
        return;
    }
    
    merchantProducts.forEach(product => {
        const productReviews = reviews.filter(r => r.product_id === product.id);
        const avgRating = productReviews.length > 0
            ? (productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length).toFixed(1)
            : 0;
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>
                <img src="${product.image_url || 'https://via.placeholder.com/50'}" 
                     style="width: 50px; height: 50px; object-fit: cover; border-radius: 5px;"
                     onerror="this.src='https://via.placeholder.com/50'">
            </td>
            <td>${product.title || 'بدون عنوان'}</td>
            <td>${product.price || 0} ريال</td>
            <td>${Math.floor(Math.random() * 100)}</td> <!-- Simulated sales -->
            <td>
                <div class="rating-stars" style="justify-content: flex-end;">
                    ${getStarRating(avgRating)}
                    <span style="margin-right: 5px; font-size: 0.9rem;">${avgRating}</span>
                </div>
            </td>
            <td>
                <span style="padding: 0.3rem 0.8rem; border-radius: 20px; font-size: 0.85rem; background: ${product.featured ? '#ffb300' : '#20c997'}; color: white;">
                    ${product.featured ? 'مميز' : 'نشط'}
                </span>
            </td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn btn-view" onclick="showProductDetail(${product.id})">
                        <i class="fas fa-eye"></i> عرض
                    </button>
                    <button class="action-btn btn-approve" onclick="editProduct(${product.id})">
                        <i class="fas fa-edit"></i> تعديل
                    </button>
                    <button class="action-btn btn-remove" onclick="deleteProduct(${product.id})">
                        <i class="fas fa-trash"></i> حذف
                    </button>
                </div>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

function loadMerchantOffers() {
    if (!currentUser) return;
    
    const container = document.getElementById('merchantOffersContainer');
    if (!container) return;
    
    const merchantOffers = offers.filter(o => o.merchant_id === currentUser.email);
    
    if (merchantOffers.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 3rem; color: #666;">
                <i class="fas fa-tag" style="font-size: 3rem; margin-bottom: 1rem; color: #ccc;"></i>
                <h3>لا توجد عروض حالياً</h3>
                <p>قم بإضافة عروض لجذب المزيد من العملاء</p>
                <button class="btn btn-primary" onclick="openMerchantAddOfferModal()" style="margin-top: 1rem;">
                    <i class="fas fa-plus"></i> إضافة عرض جديد
                </button>
            </div>
        `;
        return;
    }
    
    container.innerHTML = '';
    merchantOffers.forEach(offer => {
        const offerElement = document.createElement('div');
        offerElement.className = 'offer-card';
        
        const offerTypeText = offer.type === 'percentage' ? 'خصم %' : 'خصم ثابت';
        const isActive = offer.active && (!offer.end_date || new Date(offer.end_date) >= new Date());
        
        offerElement.innerHTML = `
            <div class="offer-info">
                <h4>${offer.name}</h4>
                <div class="offer-details">
                    <span class="offer-detail" style="background: ${isActive ? '#20c997' : '#6c757d'}; color: white;">
                        ${isActive ? 'نشط' : 'منتهي'}
                    </span>
                    <span class="offer-detail">${offerTypeText}</span>
                    <span class="offer-detail">${offer.value} ${offer.type === 'percentage' ? '%' : 'ريال'}</span>
                    ${offer.end_date ? `<span class="offer-detail">ينتهي: ${offer.end_date.split('T')[0]}</span>` : ''}
                </div>
            </div>
            <div class="action-buttons">
                <button class="action-btn ${isActive ? 'btn-remove' : 'btn-approve'}" onclick="toggleOfferStatus(${offer.id})">
                    <i class="fas fa-power-off"></i> ${isActive ? 'إيقاف' : 'تفعيل'}
                </button>
                <button class="action-btn btn-remove" onclick="deleteOffer(${offer.id})">
                    <i class="fas fa-trash"></i> حذف
                </button>
            </div>
        `;
        
        container.appendChild(offerElement);
    });
}

function loadMerchantReviews() {
    if (!currentUser) return;
    
    const tableBody = document.getElementById('merchantReviewsTableBody');
    if (!tableBody) return;
    
    // Get reviews for merchant's products
    const merchantReviews = reviews.filter(r => {
        const product = products.find(p => p.id === r.product_id);
        return product && product.merchant_id === currentUser.email;
    });
    
    tableBody.innerHTML = '';
    
    if (merchantReviews.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 2rem; color: #666;">
                    <i class="fas fa-star" style="font-size: 2rem; margin-bottom: 1rem; color: #ccc;"></i>
                    <h4>لا توجد تقييمات بعد</h4>
                </td>
            </tr>
        `;
        return;
    }
    
    merchantReviews.slice(0, 10).forEach(review => {
        const product = products.find(p => p.id === review.product_id);
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${product ? product.title : 'منتج محذوف'}</td>
            <td>${review.user_name || review.user_id}</td>
            <td>
                <div class="rating-stars" style="justify-content: flex-end;">
                    ${getStarRating(review.rating)}
                </div>
            </td>
            <td>${review.comment.substring(0, 50)}${review.comment.length > 50 ? '...' : ''}</td>
            <td>${review.created_at.split('T')[0]}</td>
            <td>
                <button class="action-btn btn-view" onclick="viewReviewDetail(${review.id})">
                    <i class="fas fa-eye"></i> عرض
                </button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

function initializeMerchantCharts() {
    // Sales Chart
    const salesCtx = document.getElementById('salesChart');
    if (salesCtx) {
        const salesChart = new Chart(salesCtx.getContext('2d'), {
            type: 'line',
            data: {
                labels: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو'],
                datasets: [{
                    label: 'المبيعات',
                    data: [12000, 19000, 15000, 25000, 22000, 30000],
                    borderColor: '#4361ee',
                    backgroundColor: 'rgba(67, 97, 238, 0.1)',
                    borderWidth: 2,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'top',
                        rtl: true
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return value.toLocaleString() + ' ر.س';
                            }
                        }
                    }
                }
            }
        });
    }
    
    // Distribution Chart
    const distributionCtx = document.getElementById('distributionChart');
    if (distributionCtx) {
        const distributionChart = new Chart(distributionCtx.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: ['الكترونيات', 'ملابس', 'أثاث', 'أخرى'],
                datasets: [{
                    data: [40, 25, 20, 15],
                    backgroundColor: [
                        '#4361ee',
                        '#20c997',
                        '#ffb300',
                        '#6c757d'
                    ]
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right',
                        rtl: true
                    }
                }
            }
        });
    }
    
    // Yearly Sales Chart
    const yearlyCtx = document.getElementById('yearlySalesChart');
    if (yearlyCtx) {
        const yearlyChart = new Chart(yearlyCtx.getContext('2d'), {
            type: 'bar',
            data: {
                labels: ['2020', '2021', '2022', '2023', '2024'],
                datasets: [{
                    label: 'المبيعات السنوية',
                    data: [50000, 75000, 120000, 180000, 220000],
                    backgroundColor: '#20c997'
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'top',
                        rtl: true
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return value.toLocaleString() + ' ر.س';
                            }
                        }
                    }
                }
            }
        });
    }
}

function loadMerchantReports() {
    if (!currentUser) return;
    
    // Update monthly report
    document.getElementById('monthlySales').textContent = '150,000';
    document.getElementById('monthlyProducts').textContent = '45';
    document.getElementById('monthlyAvgPrice').textContent = '1,200';
    
    // Update achievements
    const merchantProducts = products.filter(p => p.merchant_id === currentUser.email);
    const merchantReviews = reviews.filter(r => {
        const product = products.find(p => p.id === r.product_id);
        return product && product.merchant_id === currentUser.email;
    });
    
    document.getElementById('achievementProducts').textContent = merchantProducts.length;
    document.getElementById('achievementReviews').textContent = merchantReviews.length;
    
    // Calculate average rating
    const avgRating = merchantReviews.length > 0
        ? (merchantReviews.reduce((sum, r) => sum + r.rating, 0) / merchantReviews.length).toFixed(1)
        : 0;
    document.getElementById('achievementRating').textContent = avgRating;
    
    // Load top products
    const topProductsList = document.getElementById('topProductsList');
    if (topProductsList) {
        topProductsList.innerHTML = '';
        merchantProducts.slice(0, 5).forEach(product => {
            const li = document.createElement('li');
            li.innerHTML = `
                <span>${product.title}</span>
                <strong>${Math.floor(Math.random() * 100)} مبيع</strong>
            `;
            topProductsList.appendChild(li);
        });
    }
    
    // Load recent reviews
    const recentReviewsList = document.getElementById('recentReviewsList');
    if (recentReviewsList) {
        recentReviewsList.innerHTML = '';
        const recentReviews = merchantReviews.slice(0, 5);
        if (recentReviews.length === 0) {
            recentReviewsList.innerHTML = '<li>لا توجد تقييمات بعد</li>';
        } else {
            recentReviews.forEach(review => {
                const product = products.find(p => p.id === review.product_id);
                const li = document.createElement('li');
                li.innerHTML = `
                    <div>
                        <strong>${product ? product.title : 'منتج'}</strong>
                        <div class="rating-stars" style="font-size: 0.8rem;">
                            ${getStarRating(review.rating)}
                        </div>
                    </div>
                `;
                recentReviewsList.appendChild(li);
            });
        }
    }
    
    // Load notifications
    const notificationsList = document.getElementById('notificationsList');
    if (notificationsList) {
        const notifications = [
            'طلب جديد على منتج "ساعة ذكية"',
            'تقييم جديد 5 نجوم على منتجك',
            'عرضك سينتهي خلال 3 أيام',
            'ارتفاع في مبيعات هذا الأسبوع بنسبة 15%'
        ];
        
        notificationsList.innerHTML = '';
        notifications.forEach(notification => {
            const li = document.createElement('li');
            li.textContent = notification;
            notificationsList.appendChild(li);
        });
    }
}

function openMerchantAddProductModal() {
    openMerchantAdModal();
}

function openMerchantAddOfferModal() {
    openAddOfferModal();
}

function toggleOfferStatus(offerId) {
    const offer = offers.find(o => o.id == offerId);
    if (!offer) return;
    
    offer.active = !offer.active;
    localStorage.setItem('webaidea_offers', JSON.stringify(offers));
    
    // Re-apply offers
    applyOffersToProducts();
    renderProducts();
    
    // Refresh offers display
    loadMerchantOffers();
    
    showNotification(`✅ تم ${offer.active ? 'تفعيل' : 'إيقاف'} العرض`, 'success');
}

// ========== Product Detail with Reviews ==========
function showProductDetail(productId) {
    const product = products.find(p => p.id == productId);
    if (!product) {
        showNotification('❌ المنتج غير موجود', 'error');
        return;
    }
    
    // Get product reviews
    const productReviews = reviews.filter(r => r.product_id == productId);
    const avgRating = productReviews.length > 0
        ? (productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length).toFixed(1)
        : 0;
    
    // Calculate final price with discount
    let priceHTML = '';
    if (product.discount && product.discount > 0) {
        const discountAmount = (product.price * product.discount) / 100;
        const finalPrice = product.price - discountAmount;
        priceHTML = `
            <div class="detail-price">
                <span style="font-size: 1.2rem; color: #999; text-decoration: line-through; margin-left: 10px;">
                    ${product.price} ريال
                </span>
                ${finalPrice.toFixed(2)} ريال
                <span style="background: #ff4757; color: white; padding: 0.3rem 0.8rem; border-radius: 20px; font-size: 0.9rem; margin-right: 10px;">
                    خصم ${product.discount}%
                </span>
            </div>
        `;
    } else {
        priceHTML = `<div class="detail-price">${product.price || 0} ريال</div>`;
    }
    
    // Reviews HTML
    let reviewsHTML = '';
    if (productReviews.length > 0) {
        reviewsHTML = `
            <div class="detail-reviews" style="margin-top: 2rem;">
                <h3><i class="fas fa-star"></i> تقييمات المنتج (${productReviews.length})</h3>
                <div style="background: #f8f9fa; padding: 1rem; border-radius: 10px; margin-top: 1rem;">
                    <div style="display: flex; align-items: center; gap: 1rem; margin-bottom: 1rem;">
                        <div style="font-size: 2rem; font-weight: bold; color: #1a2a6c;">${avgRating}</div>
                        <div>
                            <div class="rating-stars" style="font-size: 1.2rem;">
                                ${getStarRating(avgRating)}
                            </div>
                            <div style="color: #666; font-size: 0.9rem;">${productReviews.length} تقييم</div>
                        </div>
                    </div>
                    
                    <div style="max-height: 300px; overflow-y: auto;">
                        ${productReviews.slice(0, 5).map(review => `
                            <div style="border-bottom: 1px solid #eee; padding: 1rem 0;">
                                <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                                    <strong>${review.user_name || review.user_id}</strong>
                                    <div class="rating-stars">
                                        ${getStarRating(review.rating)}
                                    </div>
                                </div>
                                <p style="color: #666; margin: 0;">${review.comment}</p>
                                <div style="color: #999; font-size: 0.8rem; margin-top: 0.5rem;">
                                    ${review.created_at.split('T')[0]}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    }
    
    // Add review form
    let reviewFormHTML = '';
    if (currentUser && !productReviews.some(r => r.user_id === currentUser.email)) {
        reviewFormHTML = `
            <div class="add-review" style="margin-top: 2rem;">
                <h3><i class="fas fa-edit"></i> أضف تقييمك</h3>
                <div style="background: #f8f9fa; padding: 1.5rem; border-radius: 10px;">
                    <div style="margin-bottom: 1rem;">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">تقييمك</label>
                        <div id="reviewStars" style="display: flex; gap: 5px; direction: ltr;">
                            ${[5,4,3,2,1].map(star => `
                                <i class="far fa-star" data-rating="${star}" 
                                   style="font-size: 1.5rem; color: #ffd700; cursor: pointer;"
                                   onmouseover="hoverStar(${star})"
                                   onclick="selectStar(${star})"></i>
                            `).join('')}
                        </div>
                    </div>
                    <div style="margin-bottom: 1rem;">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">تعليقك</label>
                        <textarea id="reviewComment" rows="3" style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;" placeholder="اكتب تعليقك هنا..."></textarea>
                    </div>
                    <button class="btn btn-primary" onclick="submitProductReview(${productId})" style="width: 100%;">
                        <i class="fas fa-paper-plane"></i> إرسال التقييم
                    </button>
                </div>
            </div>
        `;
    }
    
    const detailBody = document.getElementById('detailBody');
    detailBody.innerHTML = `
        <div class="detail-header">
            <div class="detail-image">
                <img src="${product.image_url || 'https://via.placeholder.com/400x300?text=No+Image'}" 
                     alt="${product.title}"
                     onerror="this.src='https://via.placeholder.com/400x300?text=Error+Loading'">
            </div>
            <div class="detail-info">
                <h2 class="detail-title">${product.title || 'بدون عنوان'}</h2>
                
                <div style="display: flex; align-items: center; gap: 1rem; margin-bottom: 1rem;">
                    <div class="rating-stars" style="font-size: 1.2rem;">
                        ${getStarRating(avgRating)}
                    </div>
                    <span style="color: #666;">(${productReviews.length} تقييم)</span>
                </div>
                
                ${priceHTML}
                
                ${product.featured ? `
                    <div class="featured-badge">
                        <i class="fas fa-crown"></i> إعلان مميز
                    </div>
                ` : ''}
                
                ${product.source === 'local' ? `
                    <div class="special-badge" style="margin-top: 10px; background: #ff9800;">
                        <i class="fas fa-laptop-house"></i> مخزن محلياً
                    </div>
                ` : ''}
                
                <div class="detail-merchant">
                    <i class="fas fa-user-tie"></i> 
                    <strong>التاجر:</strong> ${product.merchant_id || 'غير معروف'}
                </div>
                
                <div class="detail-contact">
                    <i class="fas fa-phone"></i> 
                    <strong>رقم التواصل:</strong> ${product.contact || 'غير متوفر'}
                </div>
                
                <div class="detail-date">
                    <i class="fas fa-calendar"></i> 
                    <strong>تاريخ النشر:</strong> ${product.created_at ? product.created_at.split('T')[0] : 'غير معروف'}
                </div>
            </div>
        </div>
        
        <div class="detail-description">
            <h3><i class="fas fa-align-right"></i> وصف المنتج</h3>
            <p>${product.description || 'لا يوجد وصف للمنتج'}</p>
        </div>
        
        ${reviewsHTML}
        ${reviewFormHTML}
        
        <div class="detail-actions">
            <button class="btn btn-secondary" onclick="closeDetailModal()">
                <i class="fas fa-times"></i> إغلاق
            </button>
            
            <button class="btn btn-primary" onclick="toggleWishlist(${product.id})">
                <i class="fas fa-heart"></i> ${wishlist.some(item => item.id === product.id) ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            </button>
            
            ${currentUser && (currentUser.email === product.merchant_id || currentUser.type === 'admin') ? `
                <button class="btn btn-danger" onclick="deleteProduct(${product.id})">
                    <i class="fas fa-trash"></i> حذف المنتج
                </button>
            ` : ''}
        </div>
    `;
    
    document.getElementById('productDetailModal').style.display = 'flex';
    
    // Initialize star rating
    window.selectedRating = 0;
}

function hoverStar(rating) {
    const stars = document.querySelectorAll('#reviewStars i');
    stars.forEach((star, index) => {
        if (5 - index <= rating) {
            star.classList.remove('far');
            star.classList.add('fas');
        } else {
            star.classList.remove('fas');
            star.classList.add('far');
        }
    });
}

function selectStar(rating) {
    window.selectedRating = rating;
    const stars = document.querySelectorAll('#reviewStars i');
    stars.forEach((star, index) => {
        if (5 - index <= rating) {
            star.classList.remove('far');
            star.classList.add('fas');
        } else {
            star.classList.remove('fas');
            star.classList.add('far');
        }
    });
}

function submitProductReview(productId) {
    if (!window.selectedRating || window.selectedRating === 0) {
        showNotification('❌ يرجى اختيار تقييم', 'error');
        return;
    }
    
    const comment = document.getElementById('reviewComment').value.trim();
    if (!comment) {
        showNotification('❌ يرجى كتابة تعليق', 'error');
        return;
    }
    
    submitReview(productId, window.selectedRating, comment);
    closeDetailModal();
    showProductDetail(productId);
}

// ========== Existing Functions (Updated) ==========
// [All existing functions from the original code remain here]
// Including: initializeSupabase, checkTableExists, loadProducts, renderProducts,
// createProductCard, getSampleProducts, setupEventListeners, openAuthModal,
// closeModal, switchAuthMode, handleAuth, updateUI, showMerchantPostButton,
// logoutUser, showAdminPanel, showMainSite, loadAdminData, updateAdminStats,
// loadAdminProducts, loadMerchants, loadFeaturedProducts, setupAdminEventListeners,
// switchAdminTab, handleImageUpload, displayImagePreview, removeImage,
// handleAdminAddProduct, resetAdminForm, resetSettings, saveSettings,
// redirectToInstagram, toggleMenu, showNotification, addCreateTableButton,
// createTableManually, copySQLCode, openSupabaseSQL, testDatabaseAccess

// ========== Note: Due to character limits, I've included the most important new functions.
// The existing functions from the original script.js remain unchanged and should be included.
// They handle: authentication, admin panel, product management, Supabase integration, etc.

// ========== Important: Merge this new code with your existing script.js file
// Keep all the original functions and add these new functions for:
// 1. Wishlist system
// 2. Rating and reviews
// 3. Offers and discounts
// 4. Blog system
// 5. AI assistant
// 6. Merchant panel with charts and reports