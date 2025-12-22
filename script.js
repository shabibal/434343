// script.js - النسخة المحدثة مع Firebase

// ========== Global variables ==========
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
let merchantRequests = [];

// ========== Initialize on Load ==========
window.addEventListener('DOMContentLoaded', async function() {
    console.log('🚀 ويب أيديا - نظام Firebase المتكامل');
    
    // انتظار تهيئة Firebase
    setTimeout(async () => {
        // Setup event listeners
        setupEventListeners();
        
        // Check Firebase auth state
        if (typeof firebase !== 'undefined') {
            // تحديث حالة المستخدم من Firebase
            await checkFirebaseAuthState();
        } else {
            // استخدام النسخة المحلية
            const savedUser = localStorage.getItem('webaidea_currentUser');
            if (savedUser) {
                currentUser = JSON.parse(savedUser);
                isAdminLoggedIn = currentUser.type === 'admin';
                isMerchantLoggedIn = currentUser.type === 'merchant';
                updateUI();
            }
        }
        
        // Load initial data
        await loadProducts();
        await loadBlogs();
        await loadOffers();
        await loadReviews();
        await loadUsers();
        
        // Initialize AI assistant
        initializeAIAssistant();
        
        // إضافة زر Google للواجهة
        addGoogleAuthButton();
        
    }, 1000);
});

// ========== وظائف واجهة المصادقة الأساسية ==========
function openAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) {
        modal.style.display = 'flex';
        // إضافة زر Google إن توفر
        if (typeof addGoogleAuthButton === 'function') {
            setTimeout(addGoogleAuthButton, 50);
        }
    }
}

function closeModal() {
    const modal = document.getElementById('authModal');
    if (modal) { modal.style.display = 'none'; }
}

// إعداد مستمعي الأحداث الأساسية إذا كانت الدالة غير معرفة
function setupEventListeners() {
    // زر القائمة في التنقل
    const toggleBtn = document.querySelector('.menu-toggle');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            const navLinks = document.querySelector('.nav-links');
            if (navLinks) navLinks.classList.toggle('show');
        });
    }
    // ربط زر تسجيل الدخول إن وُجد
    const loginBtn = document.querySelector('.login-btn');
    if (loginBtn) {
        loginBtn.addEventListener('click', openAuthModal);
    }
}

// ========== العروض (Firebase) ==========
async function loadOffers() {
    try {
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            const snapshot = await firebase.firestore().collection('offers').get();
            offers = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), source: 'firebase' }));
        } else {
            offers = JSON.parse(localStorage.getItem('webaidea_offers') || '[]');
        }
        renderOffers();
    } catch (error) {
        console.error('❌ خطأ في تحميل العروض:', error);
        offers = JSON.parse(localStorage.getItem('webaidea_offers') || '[]');
        renderOffers();
    }
}

function renderOffers() {
    const containers = [
        { id: 'offersContainer', filter: () => true },
        { id: 'adminOffersContainer', filter: () => true },
        { id: 'merchantOffersContainer', filter: (o) => !isAdminLoggedIn && currentUser && (o.merchant_id === (currentUser.uid || currentUser.email)) }
    ];
    containers.forEach(({ id, filter }) => {
        const container = document.getElementById(id);
        if (!container) return;
        const list = offers.filter(filter);
        if (!list.length) {
            container.innerHTML = '<div style="padding:1rem;color:#666;">لا توجد عروض حالياً</div>';
            return;
        }
        container.innerHTML = list.map(o => `
            <div class="offer-card" style="border:1px solid #eee;border-radius:8px;padding:12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;">
                <div>
                    <div style="font-weight:600;">${o.name || 'عرض'}</div>
                    <div style="color:#666;font-size:0.9rem;">${o.type} • ${o.value}</div>
                    <div style="color:${o.status === 'active' ? '#28a745' : '#dc3545'};font-size:0.9rem;">${o.status || 'inactive'}</div>
                </div>
                ${isAdminLoggedIn || (currentUser && (o.merchant_id === (currentUser.uid || currentUser.email))) ? `
                <div style="display:flex;gap:8px;">
                    <button class="btn btn-secondary" onclick="toggleOfferStatus('${o.id}')"><i class="fas fa-toggle-on"></i> تبديل الحالة</button>
                    <button class="btn btn-danger" onclick="deleteOffer('${o.id}')"><i class="fas fa-trash"></i> حذف</button>
                </div>` : ''}
            </div>
        `).join('');
    });
}

function openOffersModal() {
    const modal = document.getElementById('offersModal');
    if (modal) { modal.style.display = 'flex'; }
}

function closeOffersModal() {
    const modal = document.getElementById('offersModal');
    if (modal) { modal.style.display = 'none'; }
}

function openAddOfferModal() {
    const modal = document.getElementById('addOfferModal');
    if (modal) { modal.style.display = 'flex'; }
}

function closeAddOfferModal() {
    const modal = document.getElementById('addOfferModal');
    if (modal) { modal.style.display = 'none'; }
}

async function handleAddOffer(event) {
    event.preventDefault();
    const name = (document.getElementById('offerName') || {}).value;
    const type = (document.getElementById('offerType') || {}).value;
    const value = parseFloat((document.getElementById('offerValue') || {}).value || '0');
    const productsInput = (document.getElementById('offerProducts') || {}).value || '';
    const start = (document.getElementById('offerStart') || {}).value || null;
    const end = (document.getElementById('offerEnd') || {}).value || null;
    const description = (document.getElementById('offerDescription') || {}).value || '';

    if (!name || !type || !value) {
        showNotification('❌ يرجى ملء الحقول المطلوبة', 'error');
        return;
    }

    const payload = {
        name,
        type,
        value,
        product_ids: productsInput.split(',').map(s => s.trim()).filter(Boolean),
        start_date: start,
        end_date: end,
        description,
        status: 'active',
        created_at: (typeof firebase !== 'undefined' && firebase.firestore) ? firebase.firestore.FieldValue.serverTimestamp() : new Date().toISOString(),
        merchant_id: currentUser ? (currentUser.uid || currentUser.email) : null,
        merchant_name: currentUser ? (currentUser.name || '') : ''
    };

    try {
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            const docRef = await firebase.firestore().collection('offers').add(payload);
            offers.unshift({ id: docRef.id, ...payload, source: 'firebase' });
        } else {
            const localOffer = { id: Date.now().toString(), ...payload, source: 'local' };
            offers.unshift(localOffer);
            localStorage.setItem('webaidea_offers', JSON.stringify(offers));
        }
        renderOffers();
        closeAddOfferModal();
        showNotification('✅ تم إضافة العرض بنجاح', 'success');
    } catch (error) {
        console.error('❌ خطأ في إضافة العرض:', error);
        showNotification('❌ فشل إضافة العرض', 'error');
    }
}

async function toggleOfferStatus(offerId) {
    const offer = offers.find(o => o.id === offerId);
    if (!offer) return;
    const next = offer.status === 'active' ? 'inactive' : 'active';
    try {
        if (offer.source === 'firebase' && typeof firebase !== 'undefined' && firebase.firestore) {
            await firebase.firestore().collection('offers').doc(offerId).update({ status: next, updated_at: firebase.firestore.FieldValue.serverTimestamp() });
        }
        offer.status = next;
        localStorage.setItem('webaidea_offers', JSON.stringify(offers));
        renderOffers();
        showNotification('✅ تم تحديث حالة العرض', 'success');
    } catch (error) {
        console.error('❌ خطأ في تحديث حالة العرض:', error);
        showNotification('❌ فشل تحديث الحالة', 'error');
    }
}

async function deleteOffer(offerId) {
    if (!confirm('هل تريد حذف هذا العرض؟')) return;
    const offer = offers.find(o => o.id === offerId);
    try {
        if (offer && offer.source === 'firebase' && typeof firebase !== 'undefined' && firebase.firestore) {
            await firebase.firestore().collection('offers').doc(offerId).delete();
        }
        offers = offers.filter(o => o.id !== offerId);
        localStorage.setItem('webaidea_offers', JSON.stringify(offers));
        renderOffers();
        showNotification('✅ تم حذف العرض', 'success');
    } catch (error) {
        console.error('❌ خطأ في حذف العرض:', error);
        showNotification('❌ فشل حذف العرض', 'error');
    }
}

// ========== إدارة المستخدمين (العملاء) ==========
async function loadAllUsers() {
    try {
        let list = [];
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            const snapshot = await firebase.firestore().collection('users').get();
            list = snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data(), source: 'firebase' }));
        } else {
            list = JSON.parse(localStorage.getItem('webaidea_users') || '[]').map(u => ({ ...u, source: 'local' }));
        }
        allUsers = list;
        renderUsersTable(list);
        const totalUsersEl = document.getElementById('totalUsers');
        const statUsersEl = document.getElementById('statUsers');
        const firebaseUsersEl = document.getElementById('firebaseUsers');
        if (totalUsersEl) totalUsersEl.textContent = String(list.length);
        if (statUsersEl) statUsersEl.textContent = String(list.length);
        if (firebaseUsersEl) firebaseUsersEl.textContent = String(list.filter(u => u.source === 'firebase').length);
        showNotification('✅ تم تحديث قائمة المستخدمين', 'success');
    } catch (error) {
        console.error('❌ خطأ في تحميل المستخدمين:', error);
        showNotification('❌ فشل تحميل المستخدمين', 'error');
    }
}

function renderUsersTable(list) {
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;
    tbody.innerHTML = list.map(u => `
        <tr>
            <td>${u.name || '-'}</td>
            <td>${u.email || '-'}</td>
            <td>${u.type || 'user'}</td>
            <td>${u.source || '-'}</td>
            <td>${u.createdAt ? (u.createdAt.seconds ? new Date(u.createdAt.seconds * 1000).toLocaleDateString('ar-SA') : u.createdAt) : '-'}</td>
            <td>-</td>
            <td>${u.isActive === false ? 'غير نشط' : 'نشط'}</td>
            <td>
                <button class="action-btn btn-approve" onclick="makeUserMerchant('${u.uid}')"><i class="fas fa-user-tie"></i> جعله تاجراً</button>
                <button class="action-btn btn-view" onclick="makeUserAdmin('${u.uid}')"><i class="fas fa-user-shield"></i> جعله مديراً</button>
                <button class="action-btn btn-reject" onclick="removeMerchant('${u.uid}')"><i class="fas fa-user"></i> جعله مستخدماً</button>
            </td>
        </tr>
    `).join('');
}

async function makeUserMerchant(uid) {
    try {
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            await firebase.firestore().collection('users').doc(uid).update({ type: 'merchant', updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
            showNotification('✅ تم تحويل المستخدم إلى تاجر', 'success');
            await loadAllUsers();
        }
    } catch (error) {
        console.error('❌ خطأ في تحويل المستخدم إلى تاجر:', error);
        showNotification('❌ فشل التحديث', 'error');
    }
}

async function makeUserAdmin(uid) {
    try {
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            await firebase.firestore().collection('users').doc(uid).update({ type: 'admin', updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
            showNotification('✅ تم منح صلاحيات المدير', 'success');
            await loadAllUsers();
        }
    } catch (error) {
        console.error('❌ خطأ في منح صلاحيات المدير:', error);
        showNotification('❌ فشل التحديث', 'error');
    }
}

async function removeMerchant(uid) {
    try {
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            await firebase.firestore().collection('users').doc(uid).update({ type: 'user', updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
            showNotification('✅ تم إرجاع المستخدم لحساب عادي', 'success');
            await loadAllUsers();
        }
    } catch (error) {
        console.error('❌ خطأ في إرجاع المستخدم لحساب عادي:', error);
        showNotification('❌ فشل التحديث', 'error');
    }
}

function syncFirebaseUsers() {
    return loadAllUsers();
}

// ========== تحديث الميزات الإدارية على المنتجات ==========
async function toggleFeatured(productId) {
    try {
        const product = products.find(p => p.id == productId);
        if (!product) return;
        const next = !product.featured;
        if (product.source === 'firebase' && typeof firebase !== 'undefined' && firebase.firestore) {
            await firebase.firestore().collection('products').doc(productId).update({ featured: next, updated_at: firebase.firestore.FieldValue.serverTimestamp() });
        }
        product.featured = next;
        localStorage.setItem('webaidea_products', JSON.stringify(products));
        renderProducts();
        showNotification(next ? '✅ تم تمييز المنتج' : '✅ تم إلغاء تمييز المنتج', 'success');
    } catch (error) {
        console.error('❌ خطأ في تحديث تمييز المنتج:', error);
        showNotification('❌ فشل تحديث المنتج', 'error');
    }
}

async function editProduct(productId, updates) {
    try {
        const product = products.find(p => p.id == productId);
        if (!product) return;
        const allowed = ['title', 'description', 'price', 'status'];
        const payload = {};
        allowed.forEach(k => { if (updates && k in updates) payload[k] = updates[k]; });
        if (product.source === 'firebase' && typeof firebase !== 'undefined' && firebase.firestore) {
            await firebase.firestore().collection('products').doc(productId).update({ ...payload, updated_at: firebase.firestore.FieldValue.serverTimestamp() });
        }
        Object.assign(product, payload);
        localStorage.setItem('webaidea_products', JSON.stringify(products));
        renderProducts();
        showNotification('✅ تم تحديث المنتج', 'success');
    } catch (error) {
        console.error('❌ خطأ في تعديل المنتج:', error);
        showNotification('❌ فشل تعديل المنتج', 'error');
    }
}

// دالة التحقق من حالة Firebase
async function checkFirebaseAuthState() {
    if (firebase.auth().currentUser) {
        const user = firebase.auth().currentUser;
        await handleFirebaseUserLogin(user);
    } else {
        // التحقق من localStorage
        const savedUser = localStorage.getItem('currentUser');
        if (savedUser) {
            currentUser = JSON.parse(savedUser);
            isAdminLoggedIn = currentUser.type === 'admin';
            isMerchantLoggedIn = currentUser.type === 'merchant';
            updateUI();
        }
    }
}

// دالة التعامل مع مستخدم Firebase
async function handleFirebaseUserLogin(user) {
    try {
        // الحصول على بيانات المستخدم من Firestore
        const userDoc = await firebase.firestore().collection('users').doc(user.uid).get();
        
        if (userDoc.exists) {
            const userData = userDoc.data();
            
            currentUser = {
                uid: user.uid,
                email: user.email,
                name: userData.name || user.displayName,
                type: userData.type || 'user',
                photoURL: userData.photoURL || ''
            };
            
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            localStorage.setItem('webaidea_currentUser', JSON.stringify(currentUser));
            
            isAdminLoggedIn = currentUser.type === 'admin';
            isMerchantLoggedIn = currentUser.type === 'merchant';
            
            updateUI();
            
            // Load wishlist from Firestore
            await loadWishlistFromFirebase();
            
            console.log("✅ تم تسجيل دخول مستخدم Firebase:", currentUser.email);
        }
    } catch (error) {
        console.error("❌ خطأ في تحميل بيانات مستخدم Firebase:", error);
    }
}

// دالة إضافة زر Google للواجهة
function addGoogleAuthButton() {
    const authModal = document.getElementById('authModal');
    if (!authModal) return;
    
    const existingGoogleBtn = document.querySelector('.google-auth-btn');
    if (existingGoogleBtn) return;
    
    const googleBtn = document.createElement('div');
    googleBtn.className = 'google-auth-btn';
    googleBtn.innerHTML = `
        <button class="btn-google" onclick="firebaseAuth.signInWithGoogle()" style="
            background: white;
            color: #333;
            border: 1px solid #ddd;
            padding: 12px 24px;
            border-radius: 8px;
            font-weight: 600;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 10px;
            width: 100%;
            justify-content: center;
            margin: 10px 0;
            transition: all 0.3s;
        ">
            <img src="https://www.google.com/favicon.ico" width="20" height="20" style="border-radius: 2px;">
            تسجيل الدخول بحساب Google
        </button>
    `;
    
    const form = document.getElementById('authForm');
    const submitBtn = form.querySelector('.btn-submit');
    
    if (submitBtn) {
        form.insertBefore(googleBtn, submitBtn);
        
        // إضافة أنماط
        const style = document.createElement('style');
        style.textContent = `
            .btn-google:hover {
                background: #f8f9fa;
                border-color: #ccc;
                transform: translateY(-2px);
                box-shadow: 0 4px 8px rgba(0,0,0,0.1);
            }
        `;
        document.head.appendChild(style);
    }
}

// ========== نظام تحميل المنتجات من Firebase ==========
async function loadProducts() {
    try {
        console.log('🔄 جاري تحميل المنتجات من Firebase...');
        
        // محاولة التحميل من Firebase أولاً
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            const snapshot = await firebase.firestore().collection('products').get();
            
            if (!snapshot.empty) {
                products = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data(),
                    source: 'firebase'
                }));
                
                console.log(`📊 تم تحميل ${products.length} منتج من Firebase`);
                
            } else {
                // إذا لم توجد منتجات، استخدام النسخة المحلية
                await loadLocalProducts();
            }
        } else {
            // إذا لم يكن Firebase متاحاً
            await loadLocalProducts();
        }
        
        // تحديث المتغيرات العامة
        adminProducts = [...products];
        
        // عرض المنتجات
        renderProducts();
        
    } catch (error) {
        console.error('❌ خطأ في تحميل المنتجات:', error);
        await loadLocalProducts();
    }
}

// دالة تحميل المنتجات محلياً
async function loadLocalProducts() {
    const savedProducts = localStorage.getItem('webaidea_products');
    if (savedProducts) {
        products = JSON.parse(savedProducts);
    } else {
        products = getSampleProducts();
    }
    console.log(`📊 تم تحميل ${products.length} منتج محلياً`);
}

// ========== نظام حفظ المنتجات في Firebase ==========
async function saveProductToFirebase(product) {
    try {
        if (typeof firebase === 'undefined' || !firebase.firestore) {
            throw new Error('Firebase غير متاح');
        }
        
        const db = firebase.firestore();
        let productId = product.id;
        
        if (product.source === 'local') {
            // إنشاء منتج جديد في Firebase
            const docRef = await db.collection('products').add({
                title: product.title,
                description: product.description,
                price: product.price,
                merchant_id: product.merchant_id,
                merchant_name: product.merchant_name,
                contact: product.contact,
                image_url: product.image_url,
                featured: product.featured || false,
                status: product.status || 'active',
                created_at: firebase.firestore.FieldValue.serverTimestamp(),
                updated_at: firebase.firestore.FieldValue.serverTimestamp(),
                views: 0,
                likes: 0
            });
            
            productId = docRef.id;
            console.log("✅ تم حفظ المنتج في Firebase:", productId);
            
        } else {
            // تحديث منتج موجود
            await db.collection('products').doc(product.id).update({
                ...product,
                updated_at: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            console.log("✅ تم تحديث المنتج في Firebase:", product.id);
        }
        
        return productId;
        
    } catch (error) {
        console.error("❌ خطأ في حفظ المنتج في Firebase:", error);
        throw error;
    }
}

// ========== نظام المفضلة مع Firebase ==========
async function loadWishlistFromFirebase() {
    try {
        if (!currentUser || !currentUser.uid) return;
        
        const snapshot = await firebase.firestore()
            .collection('wishlist')
            .where('user_id', '==', currentUser.uid)
            .get();
        
        if (!snapshot.empty) {
            const wishlistItems = [];
            
            for (const doc of snapshot.docs) {
                const item = doc.data();
                const productDoc = await firebase.firestore()
                    .collection('products')
                    .doc(item.product_id)
                    .get();
                
                if (productDoc.exists) {
                    wishlistItems.push({
                        id: productDoc.id,
                        ...productDoc.data()
                    });
                }
            }
            
            wishlist = wishlistItems;
            localStorage.setItem('webaidea_wishlist', JSON.stringify(wishlist));
            updateWishlistCount();
            
            console.log("🔄 تم تحميل المفضلة من Firebase:", wishlist.length);
        }
        
    } catch (error) {
        console.error("❌ خطأ في تحميل المفضلة من Firebase:", error);
        loadWishlist();
    }
}

async function saveWishlistToFirebase() {
    try {
        if (!currentUser || !currentUser.uid) return;
        
        const batch = firebase.firestore().batch();
        
        // مسح المفضلة القديمة
        const snapshot = await firebase.firestore()
            .collection('wishlist')
            .where('user_id', '==', currentUser.uid)
            .get();
        
        snapshot.docs.forEach(doc => {
            batch.delete(doc.ref);
        });
        
        // إضافة العناصر الجديدة
        wishlist.forEach(product => {
            const wishlistRef = firebase.firestore()
                .collection('wishlist')
                .doc();
            
            batch.set(wishlistRef, {
                user_id: currentUser.uid,
                product_id: product.id,
                added_at: firebase.firestore.FieldValue.serverTimestamp()
            });
        });
        
        await batch.commit();
        console.log("✅ تم حفظ المفضلة في Firebase");
        
    } catch (error) {
        console.error("❌ خطأ في حفظ المفضلة في Firebase:", error);
    }
}

// ========== نظام المستخدمين مع Firebase ==========
async function loadUsers() {
    try {
        console.log('🔄 جاري تحميل المستخدمين من Firebase...');
        
        if (typeof firebase !== 'undefined' && firebase.firestore) {
            const snapshot = await firebase.firestore().collection('users').get();
            
            if (!snapshot.empty) {
                allUsers = snapshot.docs.map(doc => ({
                    uid: doc.id,
                    ...doc.data()
                }));
                
                console.log(`👥 تم تحميل ${allUsers.length} مستخدم من Firebase`);
                
                // تحديث إحصائيات الإدارة
                if (document.getElementById('adminPanel').style.display === 'block') {
                    updateAdminStats();
                }
                
            } else {
                await loadLocalUsers();
            }
        } else {
            await loadLocalUsers();
        }
        
    } catch (error) {
        console.error('❌ خطأ في تحميل المستخدمين:', error);
        await loadLocalUsers();
    }
}

async function loadLocalUsers() {
    const savedUsers = localStorage.getItem('webaidea_users');
    if (savedUsers) {
        allUsers = JSON.parse(savedUsers);
    }
    console.log(`👥 تم تحميل ${allUsers.length} مستخدم محلياً`);
}

// ========== تعديل دالة handleAddProduct لدعم Firebase ==========
async function handleAddProduct(event) {
    event.preventDefault();
    
    if (!currentUser) {
        showNotification('❌ يجب تسجيل الدخول أولاً', 'error');
        return;
    }
    
    const title = document.getElementById('productTitle').value.trim();
    const description = document.getElementById('productDescription').value.trim();
    const price = parseFloat(document.getElementById('productPrice').value);
    const contact = document.getElementById('productContact').value.trim();
    const featured = document.getElementById('featuredProduct').checked;
    const imageUpload = document.getElementById('imageUpload');
    
    if (!title || !description || !price || !contact) {
        showNotification('❌ يرجى ملء جميع الحقول المطلوبة', 'error');
        return;
    }
    
    if (!imageUpload.files[0]) {
        showNotification('❌ يرجى اختيار صورة للمنتج', 'error');
        return;
    }
    
    showNotification('🔄 جاري حفظ المنتج...', 'info');
    
    try {
        // تحويل الصورة إلى Base64
        const imageBase64 = await readFileAsBase64(imageUpload.files[0]);
        
        const productData = {
            id: Date.now().toString(),
            title: title,
            description: description,
            price: price,
            contact: contact,
            merchant_id: currentUser.email || currentUser.uid,
            merchant_name: currentUser.name || 'تاجر',
            image_url: imageBase64,
            featured: featured,
            status: 'pending', // في انتظار المراجعة
            created_at: new Date().toISOString(),
            source: 'local',
            views: 0,
            likes: 0
        };
        
        // محاولة الحفظ في Firebase أولاً
        try {
            const productId = await saveProductToFirebase(productData);
            productData.id = productId;
            productData.source = 'firebase';
        } catch (firebaseError) {
            console.warn("⚠️ فشل الحفظ في Firebase، سيتم الحفظ محلياً:", firebaseError);
            productData.source = 'local';
        }
        
        // إضافة المنتج للمصفوفات المحلية
        products.unshift(productData);
        adminProducts.unshift(productData);
        
        // حفظ في localStorage
        localStorage.setItem('webaidea_products', JSON.stringify(products));
        
        // تحديث الواجهة
        renderProducts();
        
        // تحديث لوحات التحكم
        if (document.getElementById('adminPanel').style.display === 'block') {
            loadAdminProducts();
            updateAdminStats();
        }
        
        if (document.getElementById('merchantPanel').style.display === 'block') {
            loadMerchantProducts();
            updateMerchantStats();
        }
        
        // إغلاق النافذة
        closeMerchantAdModal();
        
        showNotification('✅ تم إرسال المنتج بنجاح!', 'success');
        
        // إذا كان المنتج مميزاً، إرسال إشعار للإدارة
        if (featured) {
            showNotification('📋 سيتم مراجعة المنتج المميز من قبل الإدارة', 'info');
        }
        
    } catch (error) {
        console.error('❌ خطأ عام في حفظ المنتج:', error);
        showNotification('❌ فشل حفظ المنتج. حاول مرة أخرى', 'error');
    }
}

// ========== تعديل دالة handleAuth لدعم Firebase ==========
async function handleAuth(event) {
    event.preventDefault();
    
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const isLoginMode = document.getElementById('modalTitle').textContent === 'تسجيل الدخول';
    
    if (isLoginMode) {
        // تسجيل الدخول كمدير مباشرة
        if (email === 'msdfrrt@gmail.com' && password === 'Shabib95873061@99') {
            try {
                // محاولة تسجيل الدخول بـ Firebase
                await firebaseAuth.signInWithEmail(email, password);
                return;
            } catch (error) {
                // إذا فشل، استخدام النظام المحلي
                currentUser = {
                    name: 'مدير النظام',
                    email: 'msdfrrt@gmail.com',
                    type: 'admin',
                    created_at: new Date().toISOString()
                };
                
                isAdminLoggedIn = true;
                isMerchantLoggedIn = false;
                
                localStorage.setItem('webaidea_currentUser', JSON.stringify(currentUser));
                updateUI();
                closeModal();
                showNotification('✅ تم تسجيل الدخول كمدير النظام', 'success');
                
                return;
            }
        }
        
        // تسجيل الدخول العادي
        try {
            // محاولة تسجيل الدخول بـ Firebase
            const user = await firebaseAuth.signInWithEmail(email, password);
            closeModal();
        } catch (firebaseError) {
            // إذا فشل، المحاولة بالنظام المحلي
            const users = JSON.parse(localStorage.getItem('webaidea_users') || '[]');
            const user = users.find(u => u.email === email && u.password === password);
            
            if (user) {
                currentUser = user;
                isAdminLoggedIn = user.type === 'admin';
                isMerchantLoggedIn = user.type === 'merchant';
                
                localStorage.setItem('webaidea_currentUser', JSON.stringify(user));
                updateUI();
                closeModal();
                showNotification('✅ تم تسجيل الدخول بنجاح', 'success');
            } else {
                showNotification('❌ البريد الإلكتروني أو كلمة المرور غير صحيحة', 'error');
            }
        }
        
    } else {
        // إنشاء حساب جديد
        const name = document.getElementById('name').value;
        
        try {
            // محاولة إنشاء حساب بـ Firebase
            const user = await firebaseAuth.signUpWithEmail(email, password, name);
            closeModal();
            
        } catch (firebaseError) {
            // إذا فشل، استخدام النظام المحلي
            const users = JSON.parse(localStorage.getItem('webaidea_users') || '[]');
            const existingUser = users.find(u => u.email === email);
            
            if (existingUser) {
                showNotification('❌ هذا البريد الإلكتروني مسجل مسبقاً', 'error');
                return;
            }
            
            const newUser = {
                name: name,
                email: email,
                password: password,
                type: 'user',
                created_at: new Date().toISOString()
            };
            
            users.push(newUser);
            localStorage.setItem('webaidea_users', JSON.stringify(users));
            
            currentUser = newUser;
            localStorage.setItem('webaidea_currentUser', JSON.stringify(newUser));
            updateUI();
            closeModal();
            
            showNotification('✅ تم إنشاء الحساب بنجاح', 'success');
        }
    }
}

// ========== تعديل دالة logoutUser ==========
async function logoutUser() {
    if (confirm('هل تريد تسجيل الخروج؟')) {
        try {
            // محاولة تسجيل الخروج من Firebase
            await firebaseAuth.signOut();
        } catch (error) {
            // إذا فشل، استخدام النظام المحلي
            currentUser = null;
            isAdminLoggedIn = false;
            isMerchantLoggedIn = false;
            localStorage.removeItem('webaidea_currentUser');
            localStorage.removeItem('currentUser');
        }
        
        updateUI();
        showNotification('✅ تم تسجيل الخروج بنجاح', 'success');
        
        // إخفاء لوحات التحكم
        document.getElementById('adminPanel').style.display = 'none';
        document.getElementById('merchantPanel').style.display = 'none';
        
        // إظهار الموقع الرئيسي
        showMainSite();
    }
}

// ========== إضافة دوال جديدة للتعامل مع Firebase ==========

// دالة تحميل جميع البيانات من Firebase
async function syncAllDataWithFirebase() {
    if (typeof firebase === 'undefined') return;
    
    try {
        console.log('🔄 مزامنة البيانات مع Firebase...');
        
        // تحميل المنتجات
        await loadProducts();
        
        // تحميل المستخدمين
        await loadUsers();
        
        // تحميل المفضلة
        if (currentUser) {
            await loadWishlistFromFirebase();
        }
        
        // تحميل العروض
        await loadOffers();
        
        // تحميل التقييمات
        await loadReviews();
        
        console.log('✅ تمت مزامنة البيانات مع Firebase');
        
    } catch (error) {
        console.error('❌ خطأ في مزامنة البيانات:', error);
    }
}

// دالة رفع الصور إلى Firebase Storage
async function uploadImageToFirebase(file, productId) {
    try {
        if (typeof firebase === 'undefined' || !firebase.storage) {
            throw new Error('Firebase Storage غير متاح');
        }
        
        const storageRef = firebase.storage().ref();
        const fileName = `products/${productId}/${Date.now()}_${file.name}`;
        const fileRef = storageRef.child(fileName);
        
        // رفع الملف
        await fileRef.put(file);
        
        // الحصول على رابط التنزيل
        const downloadURL = await fileRef.getDownloadURL();
        
        return downloadURL;
        
    } catch (error) {
        console.error('❌ خطأ في رفع الصورة:', error);
        throw error;
    }
}

// دالة حذف المنتج من Firebase
async function deleteProductFromFirebase(productId) {
    try {
        if (typeof firebase === 'undefined' || !firebase.firestore) {
            throw new Error('Firebase غير متاح');
        }
        
        await firebase.firestore().collection('products').doc(productId).delete();
        console.log('✅ تم حذف المنتج من Firebase:', productId);
        
    } catch (error) {
        console.error('❌ خطأ في حذف المنتج من Firebase:', error);
        throw error;
    }
}

// ========== تعديل دالة deleteProduct ==========
async function deleteProduct(productId) {
    if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) return;
    
    const product = products.find(p => p.id == productId);
    if (!product) return;
    
    try {
        // محاولة الحذف من Firebase إذا كان مصدره Firebase
        if (product.source === 'firebase') {
            await deleteProductFromFirebase(productId);
        }
        
        // الحذف من المصفوفات المحلية
        products = products.filter(p => p.id != productId);
        adminProducts = adminProducts.filter(p => p.id != productId);
        
        // حفظ في localStorage
        localStorage.setItem('webaidea_products', JSON.stringify(products));
        
        // حذف التقييمات المرتبطة
        reviews = reviews.filter(r => r.product_id != productId);
        localStorage.setItem('webaidea_reviews', JSON.stringify(reviews));
        
        // حذف من المفضلة
        wishlist = wishlist.filter(item => item.id != productId);
        localStorage.setItem('webaidea_wishlist', JSON.stringify(wishlist));
        updateWishlistCount();
        
        // تحديث الواجهة
        renderProducts();
        
        // تحديث لوحات التحكم
        if (document.getElementById('adminPanel').style.display === 'block') {
            loadAdminProducts();
            updateAdminStats();
        }
        
        if (document.getElementById('merchantPanel').style.display === 'block') {
            loadMerchantProducts();
            loadMerchantReviews();
            updateMerchantStats();
        }
        
        // إغلاق النوافذ المفتوحة
        if (document.getElementById('productDetailModal').style.display === 'flex') {
            closeDetailModal();
        }
        
        if (document.getElementById('wishlistModal').style.display === 'flex') {
            closeWishlist();
        }
        
        showNotification('✅ تم حذف المنتج بنجاح', 'success');
        
    } catch (error) {
        console.error('❌ خطأ في حذف المنتج:', error);
        showNotification('❌ فشل حذف المنتج', 'error');
    }
}

// ========== وظائف عرض المنتجات الأساسية ==========
function getSampleProducts() {
    return [
        {
            id: 'p1',
            title: 'منتج تجريبي 1',
            description: 'وصف موجز للمنتج التجريبي',
            price: 99,
            contact: 'example@email.com',
            merchant_id: 'demo@merchant',
            merchant_name: 'تاجر تجريبي',
            image_url: 'https://images.unsplash.com/photo-1512436991641-6745cdb1723f?q=80&w=600&auto=format&fit=crop',
            featured: true,
            status: 'active',
            source: 'local',
            views: 0,
            likes: 0
        },
        {
            id: 'p2',
            title: 'منتج تجريبي 2',
            description: 'وصف موجز للمنتج التجريبي',
            price: 149,
            contact: 'merchant@example.com',
            merchant_id: 'demo@merchant',
            merchant_name: 'تاجر تجريبي',
            image_url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?q=80&w=600&auto=format&fit=crop',
            featured: false,
            status: 'active',
            source: 'local',
            views: 0,
            likes: 0
        }
    ];
}

function renderProducts() {
    const featuredContainer = document.getElementById('featuredProductsContainerMain');
    const productsContainer = document.getElementById('productsContainer');
    if (featuredContainer) {
        const featured = products.filter(p => p.featured);
        featuredContainer.innerHTML = featured.map(p => productCard(p, true)).join('') || '<div style="padding:1rem;color:#666;">لا توجد منتجات مميزة</div>';
    }
    if (productsContainer) {
        const regular = products.filter(p => !p.featured);
        productsContainer.innerHTML = regular.map(p => productCard(p, false)).join('') || '<div style="padding:1rem;color:#666;">لا توجد منتجات</div>';
    }
}

function productCard(p, isFeatured) {
    return `
    <div class="product-card ${isFeatured ? 'featured' : ''}" style="border:1px solid #eee;border-radius:8px;overflow:hidden;">
        <div class="product-image" style="height:200px;overflow:hidden;">
            <img src="${p.image_url}" alt="${p.title}" style="width:100%;height:100%;object-fit:cover;">
        </div>
        <div class="product-content" style="padding:12px;">
            <h3 style="margin:0 0 8px;">${p.title}</h3>
            <p style="color:#666;font-size:0.9rem;margin:0 0 10px;">${p.description}</p>
            <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="font-weight:700;color:#20c997;">${p.price} ريال</span>
                <div style="display:flex;gap:8px;">
                    <button class="btn btn-secondary" onclick="showProductDetail('${p.id}')"><i class="fas fa-eye"></i> تفاصيل</button>
                    <button class="btn btn-primary" onclick="toggleWishlist('${p.id}')"><i class="fas fa-heart"></i> مفضلة</button>
                </div>
            </div>
        </div>
    </div>`;
}

function showProductDetail(productId) {
    const product = products.find(p => p.id == productId);
    const modal = document.getElementById('productDetailModal');
    const body = document.getElementById('detailBody');
    if (!product || !modal || !body) return;
    body.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;">
            <img src="${product.image_url}" alt="${product.title}" style="width:100%;border-radius:8px;">
            <div>
                <h2>${product.title}</h2>
                <p>${product.description}</p>
                <div style="margin-top:8px;color:#20c997;font-weight:700;">${product.price} ريال</div>
                <div style="margin-top:12px;display:flex;gap:8px;">
                    <button class="btn btn-primary" onclick="toggleWishlist('${product.id}')"><i class="fas fa-heart"></i> مفضلة</button>
                    <button class="btn btn-secondary" onclick="closeDetailModal()"><i class="fas fa-times"></i> إغلاق</button>
                </div>
            </div>
        </div>`;
    modal.style.display = 'flex';
}

function closeDetailModal() {
    const modal = document.getElementById('productDetailModal');
    if (modal) modal.style.display = 'none';
}

function showMainSite() {
    const adminPanel = document.getElementById('adminPanel');
    const merchantPanel = document.getElementById('merchantPanel');
    if (adminPanel) adminPanel.style.display = 'none';
    if (merchantPanel) merchantPanel.style.display = 'none';
    ['.main-image-section', '.hero', '.products-section', '.blog-section', '.how-section', '.footer', '.navbar'].forEach(selector => {
        const el = document.querySelector(selector);
        if (el) el.style.display = '';
    });
}

// ========== إضافة مستخدم إداري إلى Firebase ==========
async function addAdminUserToFirebase() {
    try {
        if (typeof firebase === 'undefined') return;
        
        const adminUser = {
            email: 'msdfrrt@gmail.com',
            name: 'مدير النظام',
            type: 'admin',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            lastLogin: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        // البحث عن المستخدم
        const snapshot = await firebase.firestore()
            .collection('users')
            .where('email', '==', 'msdfrrt@gmail.com')
            .get();
        
        if (snapshot.empty) {
            // إنشاء مستخدم جديد
            await firebase.firestore().collection('users').add(adminUser);
            console.log('✅ تم إضافة المستخدم الإداري إلى Firebase');
        } else {
            console.log('ℹ️ المستخدم الإداري موجود بالفعل في Firebase');
        }
        
    } catch (error) {
        console.error('❌ خطأ في إضافة المستخدم الإداري:', error);
    }
}

// ========== تحديث دالة التعامل مع المفضلة ==========
async function toggleWishlist(productId) {
    const product = products.find(p => p.id == productId);
    if (!product) return;
    
    const index = wishlist.findIndex(item => item.id == productId);
    
    if (index === -1) {
        // Add to wishlist
        wishlist.push(product);
        showNotification('✅ تمت إضافة المنتج إلى المفضلة', 'success');
        
        // حفظ في Firebase
        await saveWishlistItemToFirebase(productId);
        
    } else {
        // Remove from wishlist
        wishlist.splice(index, 1);
        showNotification('✅ تمت إزالة المنتج من المفضلة', 'success');
        
        // حذف من Firebase
        await removeWishlistItemFromFirebase(productId);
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

async function saveWishlistItemToFirebase(productId) {
    try {
        if (!currentUser || !currentUser.uid || typeof firebase === 'undefined') return;
        
        await firebase.firestore().collection('wishlist').add({
            user_id: currentUser.uid,
            product_id: productId,
            added_at: firebase.firestore.FieldValue.serverTimestamp()
        });
        
    } catch (error) {
        console.error('❌ خطأ في حفظ العنصر في المفضلة:', error);
    }
}

async function removeWishlistItemFromFirebase(productId) {
    try {
        if (!currentUser || !currentUser.uid || typeof firebase === 'undefined') return;
        
        const snapshot = await firebase.firestore()
            .collection('wishlist')
            .where('user_id', '==', currentUser.uid)
            .where('product_id', '==', productId)
            .get();
        
        if (!snapshot.empty) {
            const batch = firebase.firestore().batch();
            snapshot.docs.forEach(doc => {
                batch.delete(doc.ref);
            });
            await batch.commit();
        }
        
    } catch (error) {
        console.error('❌ خطأ في حذف العنصر من المفضلة:', error);
    }
}

// ========== إضافة زر مزامنة مع Firebase ==========
function addFirebaseSyncButton() {
    // إضافة زر في لوحة الإدارة
    const adminHeader = document.querySelector('.admin-header-top');
    if (adminHeader) {
        const syncBtn = document.createElement('button');
        syncBtn.className = 'btn btn-secondary';
        syncBtn.innerHTML = '<i class="fas fa-sync-alt"></i> مزامنة مع Firebase';
        syncBtn.onclick = syncAllDataWithFirebase;
        
        adminHeader.appendChild(syncBtn);
    }
}

// ========== تحديث دالة showAdminPanel ==========
function showAdminPanel() {
    if (!isAdminLoggedIn) {
        alert('❌ يجب أن تكون مديراً للدخول');
        return;
    }
    
    const adminPanel = document.getElementById('adminPanel');
    if (!adminPanel) return;
    
    adminPanel.style.display = 'block';
    
    // Hide main site sections
    const sectionsToHide = ['.main-image-section', '.hero', '.products-section', '.blog-section', '.how-section', '.footer'];
    sectionsToHide.forEach(selector => {
        const element = document.querySelector(selector);
        if (element) element.style.display = 'none';
    });
    
    // Hide original navbar
    const navbar = document.querySelector('.navbar');
    if (navbar) navbar.style.display = 'none';
    
    // Load admin data
    loadAdminData();
    
    // إضافة زر المزامنة
    addFirebaseSyncButton();
    
    showNotification('👑 مرحباً بك في لوحة الإدارة', 'success');
}

// ========== التهيئة النهائية ==========

// تحديث القائمة في نهاية script.js
window.openAuthModal = openAuthModal;
window.closeModal = closeModal;
window.closeDetailModal = closeDetailModal;
window.switchAuthMode = switchAuthMode;
window.handleAuth = handleAuth;
window.updateUI = updateUI;
window.logoutUser = logoutUser;
window.showAdminPanel = showAdminPanel;
window.showMainSite = showMainSite;
// ... باقي الدوال كما هي

// إضافة دالة المزامنة للاستخدام العام

window.loadAdminData = loadAdminData;
window.updateAdminStats = updateAdminStats;
window.loadAdminProducts = loadAdminProducts;
window.loadMerchants = loadMerchants;
window.loadFeaturedProducts = loadFeaturedProducts;
window.setupAdminEventListeners = setupAdminEventListeners;
window.switchAdminTab = switchAdminTab;
window.handleImageUpload = handleImageUpload;
window.displayImagePreview = displayImagePreview;
window.removeImage = removeImage;
window.handleAdminAddProduct = handleAdminAddProduct;
window.resetAdminForm = resetAdminForm;
window.resetSettings = resetSettings;
window.saveSettings = saveSettings;
window.redirectToInstagram = redirectToInstagram;
window.toggleMenu = toggleMenu;
window.showNotification = showNotification;
window.toggleWishlist = toggleWishlist;
window.showWishlist = showWishlist;
window.closeWishlist = closeWishlist;
window.removeFromWishlist = removeFromWishlist;
window.openOffersModal = openOffersModal;
window.closeOffersModal = closeOffersModal;
window.openAddOfferModal = openAddOfferModal;
window.closeAddOfferModal = closeAddOfferModal;
window.handleAddOffer = handleAddOffer;
window.deleteOffer = deleteOffer;
window.showProductDetail = showProductDetail;
window.hoverStar = hoverStar;
window.selectStar = selectStar;
window.submitProductReview = submitProductReview;
window.showMerchantPanel = showMerchantPanel;
window.loadMerchantData = loadMerchantData;
window.updateMerchantStats = updateMerchantStats;
window.loadMerchantProducts = loadMerchantProducts;
window.loadMerchantOffers = loadMerchantOffers;
window.loadMerchantReviews = loadMerchantReviews;
window.initializeMerchantCharts = initializeMerchantCharts;
window.loadMerchantReports = loadMerchantReports;
window.openMerchantAddProductModal = openMerchantAddProductModal;
window.openMerchantAddOfferModal = openMerchantAddOfferModal;
window.toggleOfferStatus = toggleOfferStatus;
window.toggleFeatured = toggleFeatured;
window.deleteProduct = deleteProduct;
window.editProduct = editProduct;
window.viewReviewDetail = viewReviewDetail;
window.viewMerchantDetails = viewMerchantDetails;
window.viewUserDetails = viewUserDetails;
window.deleteReview = deleteReview;
window.openMerchantAdModal = openMerchantAdModal;
window.closeMerchantAdModal = closeMerchantAdModal;
window.handleAddProduct = handleAddProduct;
window.loadAllUsers = loadAllUsers;
window.loadAllReviews = loadAllReviews;
window.toggleAIChat = toggleAIChat;
window.handleAIKeyPress = handleAIKeyPress;
window.sendAIMessage = sendAIMessage;
window.makeUserMerchant = makeUserMerchant;
window.removeMerchant = removeMerchant;
window.makeUserAdmin = makeUserAdmin;
window.readFileAsBase64 = readFileAsBase64;
window.syncAllDataWithFirebase = syncAllDataWithFirebase;

console.log("✅ نظام Firebase جاهز للعمل!");
// Initialize AITools globally
window.AITools = {
    quickQuestion: function(question) {
        const input = document.getElementById('aiInput');
        if (input) {
            input.value = question;
            sendAIMessage();
        }
    }
};