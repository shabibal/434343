// ========== Supabase Configuration ==========
const WEBAIDEA_SUPABASE_URL = 'https://teplbwwhawnirulmbpyd.supabase.co';
const WEBAIDEA_SUPABASE_KEY = 'sb_publishable_pKHbbzYnwfAaoXDmDH_Ctg_iKTiP6zf';

// Global variables
let currentUser = null;
let isAdminLoggedIn = false;
let products = [];
let uploadedImages = [];
let adminProducts = [];
let allUsers = []; // قائمة جميع المستخدمين

// ========== Initialize on Load ==========
window.addEventListener('DOMContentLoaded', async function() {
    console.log('🚀 ويب أيديا مع Supabase - متصل!');
    
    // Setup event listeners first
    setupEventListeners();
    
    // Initialize Supabase client
    initializeSupabase();
    
    // Check if admin is logged in
    const savedUser = localStorage.getItem('webaidea_currentUser');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        isAdminLoggedIn = currentUser.type === 'admin';
        updateUI();
    }
    
    // Load products
    await loadProducts();
    
    // إضافة هذا الكود هنا للتحقق من وجود الجدول وإظهار زر الإنشاء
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
});

// ========== Initialize Supabase Client ==========
function initializeSupabase() {
    try {
        // Check if supabase is already initialized
        if (window.webaideaSupabase) {
            console.log('✅ Supabase client already initialized');
            return window.webaideaSupabase;
        }
        
        // Create new client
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
            console.log('❌ خطأ في التحقق من الجدول:', error.message);
            
            // التحقق من أنواع الأخطاء المختلفة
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
}

// ========== Create Product Card ==========
function createProductCard(product, isFeatured) {
    const card = document.createElement('div');
    card.className = 'product-card';
    
    // Featured badge
    if (product.featured) {
        card.innerHTML = `<div class="special-badge"><i class="fas fa-crown"></i> مميز</div>`;
    }
    
    // Sync status badge
    if (product.source === 'local') {
        card.innerHTML += `
            <div class="special-badge" style="top: ${product.featured ? '45px' : '10px'}; background: #ff9800;">
                <i class="fas fa-laptop-house"></i> محلي
            </div>
        `;
    }
    
    card.innerHTML += `
        <div class="product-image">
            <img src="${product.image_url || 'https://via.placeholder.com/300x200?text=No+Image'}" 
                 alt="${product.title || 'منتج'}" 
                 loading="lazy"
                 onerror="this.src='https://via.placeholder.com/300x200?text=Error+Loading'">
        </div>
        <div class="product-info">
            <h3 class="product-title">${product.title || 'بدون عنوان'}</h3>
            <p class="product-description">
                ${(product.description || '').substring(0, 80)}${product.description && product.description.length > 80 ? '...' : ''}
            </p>
            <div class="product-meta">
                <div>
                    <div class="product-price">${product.price || 0} ريال</div>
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
            description: "سماعات لاسلكية بتقنية إلغاء الضوضاء، بطارية تدوم 20 ساعة",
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

// ========== إدارة المستخدمين ==========

// تحميل جميع المستخدمين
async function loadAllUsers() {
    try {
        showNotification('🔄 جاري تحميل المستخدمين...', 'info');
        
        // جلب المستخدمين من localStorage أولاً
        const savedUsers = localStorage.getItem('webaidea_users');
        if (savedUsers) {
            allUsers = JSON.parse(savedUsers);
        }
        
        // إضافة المستخدمين الحاليين من المنتجات
        const merchants = [...new Set(adminProducts.map(p => p.merchant_id))].filter(m => m);
        
        merchants.forEach(merchantEmail => {
            if (!allUsers.some(u => u.email === merchantEmail)) {
                allUsers.push({
                    name: merchantEmail.split('@')[0],
                    email: merchantEmail,
                    type: 'merchant',
                    joinedDate: new Date().toISOString(),
                    productCount: adminProducts.filter(p => p.merchant_id === merchantEmail).length,
                    status: 'نشط'
                });
            }
        });
        
        // إضافة المستخدم الحالي إذا كان موجوداً
        if (currentUser && !allUsers.some(u => u.email === currentUser.email)) {
            allUsers.push({
                name: currentUser.name,
                email: currentUser.email,
                type: currentUser.type,
                joinedDate: new Date().toISOString(),
                productCount: 0,
                status: 'نشط'
            });
        }
        
        // حفظ المستخدمين
        localStorage.setItem('webaidea_users', JSON.stringify(allUsers));
        
        // عرض المستخدمين
        displayUsersTable();
        
        showNotification(`✅ تم تحميل ${allUsers.length} مستخدم`, 'success');
        
    } catch (error) {
        console.error('❌ خطأ في تحميل المستخدمين:', error);
        showNotification('❌ فشل تحميل المستخدمين', 'error');
    }
}

// عرض جدول المستخدمين
function displayUsersTable() {
    const tableBody = document.getElementById('usersTableBody');
    if (!tableBody) return;
    
    tableBody.innerHTML = '';
    
    if (allUsers.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 2rem; color: #666;">
                    <i class="fas fa-users" style="font-size: 2rem; margin-bottom: 1rem; color: #ccc;"></i>
                    <h4>لا يوجد مستخدمون مسجلون</h4>
                </td>
            </tr>
        `;
        return;
    }
    
    allUsers.forEach(user => {
        const row = document.createElement('tr');
        
        // تحديد لون نوع الحساب
        let typeColor = '#666';
        let typeText = 'مستخدم';
        if (user.type === 'merchant') {
            typeColor = '#4361ee';
            typeText = 'تاجر';
        } else if (user.type === 'admin') {
            typeColor = '#7209b7';
            typeText = 'مدير';
        }
        
        row.innerHTML = `
            <td>${user.name || 'غير معروف'}</td>
            <td>${user.email}</td>
            <td>
                <span style="padding: 0.3rem 0.8rem; border-radius: 20px; font-size: 0.85rem; background: ${typeColor}; color: white;">
                    ${typeText}
                </span>
            </td>
            <td>${user.joinedDate ? user.joinedDate.split('T')[0] : 'غير معروف'}</td>
            <td>${user.productCount || 0}</td>
            <td>
                <span style="padding: 0.3rem 0.8rem; border-radius: 20px; font-size: 0.85rem; background: #2e7d32; color: white;">
                    ${user.status || 'نشط'}
                </span>
            </td>
            <td>
                <div class="action-buttons">
                    ${user.type !== 'admin' ? `
                        <button class="action-btn btn-approve" onclick="convertToMerchant('${user.email}')">
                            <i class="fas fa-user-tie"></i> ${user.type === 'merchant' ? 'إلغاء' : 'تحويل لتاجر'}
                        </button>
                    ` : ''}
                    ${user.type !== 'admin' ? `
                        <button class="action-btn btn-remove" onclick="deleteUser('${user.email}')">
                            <i class="fas fa-trash"></i> حذف
                        </button>
                    ` : ''}
                </div>
            </td>
        `;
        tableBody.appendChild(row);
    });
    
    // إضافة مستمع البحث
    const searchInput = document.getElementById('searchUsers');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            filterUsersTable(this.value);
        });
    }
}

// تحويل مستخدم إلى تاجر
function convertToMerchant(userEmail) {
    if (!confirm(`هل تريد ${allUsers.find(u => u.email === userEmail)?.type === 'merchant' ? 'إلغاء تحويل' : 'تحويل'} هذا المستخدم إلى تاجر؟`)) {
        return;
    }
    
    const userIndex = allUsers.findIndex(u => u.email === userEmail);
    if (userIndex === -1) return;
    
    if (allUsers[userIndex].type === 'merchant') {
        // تحويل من تاجر إلى مستخدم عادي
        allUsers[userIndex].type = 'user';
        showNotification(`✅ تم تحويل ${allUsers[userIndex].name} إلى مستخدم عادي`, 'success');
    } else {
        // تحويل إلى تاجر
        allUsers[userIndex].type = 'merchant';
        showNotification(`✅ تم تحويل ${allUsers[userIndex].name} إلى تاجر`, 'success');
    }
    
    // حفظ التغييرات
    localStorage.setItem('webaidea_users', JSON.stringify(allUsers));
    
    // تحديث الجدول
    displayUsersTable();
    
    // إذا كان المستخدم الحالي هو الذي تم تحويله، تحديث واجهته
    if (currentUser && currentUser.email === userEmail) {
        currentUser.type = allUsers[userIndex].type;
        localStorage.setItem('webaidea_currentUser', JSON.stringify(currentUser));
        updateUI();
    }
}

// حذف مستخدم
function deleteUser(userEmail) {
    if (!confirm('هل تريد حذف هذا المستخدم؟ لا يمكن التراجع عن هذا الإجراء.')) {
        return;
    }
    
    // منع حذف المستخدم الحالي
    if (currentUser && currentUser.email === userEmail) {
        showNotification('❌ لا يمكن حذف حسابك الحالي', 'error');
        return;
    }
    
    // منع حذف المدير
    const userToDelete = allUsers.find(u => u.email === userEmail);
    if (userToDelete && userToDelete.type === 'admin') {
        showNotification('❌ لا يمكن حذف حساب المدير', 'error');
        return;
    }
    
    // حذف المنتجات الخاصة بالمستخدم إذا كان تاجراً
    if (userToDelete.type === 'merchant') {
        const userProducts = products.filter(p => p.merchant_id === userEmail);
        userProducts.forEach(product => {
            deleteProduct(product.id);
        });
    }
    
    // حذف المستخدم من القائمة
    allUsers = allUsers.filter(u => u.email !== userEmail);
    
    // حفظ التغييرات
    localStorage.setItem('webaidea_users', JSON.stringify(allUsers));
    
    // تحديث الجدول
    displayUsersTable();
    
    showNotification('✅ تم حذف المستخدم بنجاح', 'success');
}

// تصفية جدول المستخدمين
function filterUsersTable(searchTerm) {
    const tableBody = document.getElementById('usersTableBody');
    if (!tableBody) return;
    
    const rows = tableBody.querySelectorAll('tr');
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        if (text.includes(searchTerm.toLowerCase()) || !searchTerm) {
            row.style.display = '';
        } else {
            row.style.display = 'none';
        }
    });
}

// عرض نافذة إضافة مستخدم جديد
function showAddUserModal() {
    const modal = document.createElement('div');
    modal.id = 'addUserModal';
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
    
    modal.innerHTML = `
        <div style="background: white; padding: 2rem; border-radius: 12px; width: 90%; max-width: 500px; max-height: 90vh; overflow-y: auto;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
                <h2 style="margin: 0; color: #333;">
                    <i class="fas fa-user-plus"></i> إضافة مستخدم جديد
                </h2>
                <span onclick="closeAddUserModal()" style="font-size: 1.5rem; cursor: pointer; color: #666;">&times;</span>
            </div>
            
            <form id="addUserForm" onsubmit="handleAddUser(event)">
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">الاسم الكامل *</label>
                    <input type="text" id="newUserName" required style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;" placeholder="أدخل الاسم الكامل">
                </div>
                
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">البريد الإلكتروني *</label>
                    <input type="email" id="newUserEmail" required style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;" placeholder="example@email.com">
                </div>
                
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">نوع الحساب *</label>
                    <select id="newUserType" required style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;">
                        <option value="">اختر نوع الحساب</option>
                        <option value="user">مستخدم عادي</option>
                        <option value="merchant">تاجر</option>
                    </select>
                </div>
                
                <div style="background: #fff8e1; padding: 1rem; border-radius: 8px; border-right: 4px solid #ffb300; margin-bottom: 1.5rem;">
                    <p style="margin: 0; color: #666; font-size: 0.9rem;">
                        <i class="fas fa-info-circle"></i> سيتم إنشاء حساب للمستخدم بدون كلمة مرور. يمكن للمستخدم تغيير كلمة المرور لاحقاً.
                    </p>
                </div>
                
                <button type="submit" style="background: linear-gradient(135deg, #4361ee, #3a0ca3); color: white; width: 100%; padding: 1rem; border-radius: 8px; border: none; font-weight: 600; cursor: pointer;">
                    <i class="fas fa-user-plus"></i> إضافة المستخدم
                </button>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
}

function closeAddUserModal() {
    const modal = document.getElementById('addUserModal');
    if (modal) modal.remove();
}

function handleAddUser(event) {
    event.preventDefault();
    
    const name = document.getElementById('newUserName').value.trim();
    const email = document.getElementById('newUserEmail').value.trim();
    const type = document.getElementById('newUserType').value;
    
    if (!name || !email || !type) {
        showNotification('❌ يرجى ملء جميع الحقول المطلوبة', 'error');
        return;
    }
    
    // التحقق من عدم وجود مستخدم بنفس البريد
    if (allUsers.some(u => u.email === email)) {
        showNotification('❌ البريد الإلكتروني مسجل بالفعل', 'error');
        return;
    }
    
    // إضافة المستخدم الجديد
    allUsers.push({
        name: name,
        email: email,
        type: type,
        joinedDate: new Date().toISOString(),
        productCount: 0,
        status: 'نشط'
    });
    
    // حفظ التغييرات
    localStorage.setItem('webaidea_users', JSON.stringify(allUsers));
    
    // إغلاق النافذة وتحديث الجدول
    closeAddUserModal();
    displayUsersTable();
    
    showNotification(`✅ تم إضافة المستخدم ${name} بنجاح`, 'success');
}

// ========== Add Product to Supabase ==========
async function addProductToSupabase(title, price, description, imageUrl, contact, featured = false) {
    try {
        if (!currentUser) {
            showNotification('❌ يجب تسجيل الدخول أولاً', 'error');
            return false;
        }
        
        // التحقق أولاً من وجود الجدول
        const tableExists = await checkTableExists();
        
        if (!tableExists) {
            showNotification('❌ جدول المنتجات غير موجود! استخدم زر إنشاء الجداول', 'error');
            addCreateTableButton(); // تأكد من ظهور الزر
            return false;
        }
        
        showNotification('🔄 جاري نشر المنتج إلى السحابة...', 'info');
        
        // إذا كانت الصورة base64، نحولها أولاً
        let finalImageUrl = imageUrl;
        if (imageUrl.startsWith('data:image')) {
            finalImageUrl = await uploadImageToServer(imageUrl);
        }
        
        const productData = {
            title: title,
            price: parseFloat(price),
            description: description,
            image_url: finalImageUrl,
            merchant_id: currentUser.email,
            contact: contact,
            featured: featured,
            created_at: new Date().toISOString()
        };
        
        const { data, error } = await window.webaideaSupabase
            .from('products')
            .insert([productData])
            .select();
        
        if (error) {
            console.error('❌ خطأ في إضافة المنتج:', error);
            showNotification('❌ فشل نشر المنتج: ' + error.message, 'error');
            return false;
        }
        
        console.log('✅ تم إضافة المنتج إلى Supabase:', data);
        
        // Add to local array
        if (data && data[0]) {
            const newProduct = data[0];
            products.unshift(newProduct);
            adminProducts.unshift(newProduct);
            renderProducts();
            
            // تحديث لوحة الإدارة إذا كانت مفتوحة
            if (document.getElementById('adminPanel').style.display === 'block') {
                updateAdminStats();
                loadAdminProducts();
                loadFeaturedProducts();
                loadMerchants();
            }
        }
        
        showNotification('✅ تم نشر المنتج بنجاح! (يظهر للجميع)', 'success');
        
        return true;
        
    } catch (error) {
        console.error('❌ خطأ في إضافة المنتج إلى Supabase:', error);
        showNotification('❌ فشل نشر المنتج: ' + error.message, 'error');
        
        // Fallback to local storage
        return await addProductLocally(title, price, description, imageUrl, contact, featured);
    }
}

// ========== Add Product Locally (Fallback) ==========
async function addProductLocally(title, price, description, imageUrl, contact, featured = false) {
    try {
        // Create product object
        const newProduct = {
            id: Date.now(),
            title: title,
            price: parseFloat(price),
            description: description,
            image_url: imageUrl,
            merchant_id: currentUser.email,
            contact: contact,
            featured: featured,
            created_at: new Date().toISOString(),
            source: 'local'
        };
        
        // Add to products array
        products.unshift(newProduct);
        adminProducts.unshift(newProduct);
        
        // Save to localStorage as backup
        saveProductsToLocalStorage();
        
        // Render products
        renderProducts();
        
        showNotification('✅ تم حفظ المنتج محلياً (انتظر إنشاء الجداول)', 'warning');
        
        return true;
        
    } catch (error) {
        console.error('❌ خطأ في حفظ المنتج محلياً:', error);
        showNotification('❌ فشل حفظ المنتج', 'error');
        return false;
    }
}

// ========== Save Products to Local Storage ==========
function saveProductsToLocalStorage() {
    try {
        // Filter out sample products
        const userProducts = products.filter(p => p.source !== 'sample');
        localStorage.setItem('webaidea_products_backup', JSON.stringify(userProducts));
        console.log('💾 تم حفظ نسخة احتياطية محلية');
    } catch (error) {
        console.error('❌ خطأ في حفظ النسخة الاحتياطية:', error);
    }
}

// ========== Delete Product ==========
async function deleteProduct(productId) {
    try {
        if (!confirm('هل تريد حذف هذا المنتج؟')) return false;
        
        // التحقق من وجود الجدول
        const tableExists = await checkTableExists();
        
        if (!tableExists) {
            // Delete locally
            products = products.filter(p => p.id != productId);
            adminProducts = adminProducts.filter(p => p.id != productId);
            saveProductsToLocalStorage();
            renderProducts();
            
            // تحديث لوحة الإدارة
            if (document.getElementById('adminPanel').style.display === 'block') {
                updateAdminStats();
                loadAdminProducts();
                loadFeaturedProducts();
                loadMerchants();
            }
            
            showNotification('✅ تم حذف المنتج محلياً', 'success');
            return true;
        }
        
        const { error } = await window.webaideaSupabase
            .from('products')
            .delete()
            .eq('id', productId);
        
        if (error) {
            if (error.message.includes('does not exist')) {
                // Delete locally
                products = products.filter(p => p.id != productId);
                adminProducts = adminProducts.filter(p => p.id != productId);
                saveProductsToLocalStorage();
                renderProducts();
                
                // تحديث لوحة الإدارة
                if (document.getElementById('adminPanel').style.display === 'block') {
                    updateAdminStats();
                    loadAdminProducts();
                    loadFeaturedProducts();
                    loadMerchants();
                }
                
                showNotification('✅ تم حذف المنتج محلياً', 'success');
                return true;
            }
            throw error;
        }
        
        // Remove from local arrays
        products = products.filter(p => p.id != productId);
        adminProducts = adminProducts.filter(p => p.id != productId);
        renderProducts();
        
        // تحديث لوحة الإدارة
        if (document.getElementById('adminPanel').style.display === 'block') {
            updateAdminStats();
            loadAdminProducts();
            loadFeaturedProducts();
            loadMerchants();
        }
        
        showNotification('✅ تم حذف المنتج من السحابة (حذف من الجميع)', 'success');
        
        return true;
        
    } catch (error) {
        console.error('❌ خطأ في حذف المنتج:', error);
        showNotification('❌ فشل حذف المنتج', 'error');
        return false;
    }
}

// ========== Show Product Detail ==========
function showProductDetail(productId) {
    const product = products.find(p => p.id == productId);
    if (!product) {
        showNotification('❌ المنتج غير موجود', 'error');
        return;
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
                <div class="detail-price">${product.price || 0} ريال</div>
                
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
        
        <div class="detail-actions">
            <button class="btn btn-secondary" onclick="closeDetailModal()">
                <i class="fas fa-times"></i> إغلاق
            </button>
            
            ${currentUser && (currentUser.email === product.merchant_id || currentUser.type === 'admin') ? `
                <button class="btn btn-danger" onclick="deleteProduct(${product.id})">
                    <i class="fas fa-trash"></i> حذف المنتج
                </button>
            ` : ''}
        </div>
    `;
    
    document.getElementById('productDetailModal').style.display = 'flex';
}

// ========== Setup Event Listeners ==========
function setupEventListeners() {
    // Login button
    const loginBtn = document.querySelector('.login-btn');
    if (loginBtn) {
        loginBtn.addEventListener('click', openAuthModal);
    }
    
    // Admin dashboard button
    const adminBtn = document.getElementById('adminDashboardBtn');
    if (adminBtn) {
        adminBtn.addEventListener('click', showAdminPanel);
    }
    
    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logoutUser);
    }
    
    // Contact button
    const contactBtn = document.querySelector('.btn-contact');
    if (contactBtn) {
        contactBtn.addEventListener('click', redirectToInstagram);
    }
    
    // Menu toggle
    const menuToggle = document.querySelector('.menu-toggle');
    if (menuToggle) {
        menuToggle.addEventListener('click', toggleMenu);
    }
    
    // Close modal on outside click
    window.addEventListener('click', (e) => {
        const authModal = document.getElementById('authModal');
        if (authModal && e.target === authModal) {
            closeModal();
        }
        
        const detailModal = document.getElementById('productDetailModal');
        if (detailModal && e.target === detailModal) {
            closeDetailModal();
        }
    });
}

// ========== Merchant Post Ad ==========
function openMerchantAdModal() {
    if (!currentUser) {
        alert('❌ يجب تسجيل الدخول أولاً');
        openAuthModal();
        return;
    }
    
    if (currentUser.type !== 'merchant' && currentUser.type !== 'admin') {
        alert('❌ يجب أن تكون تاجراً لنشر إعلان');
        return;
    }
    
    const modal = document.createElement('div');
    modal.id = 'merchantAdModal';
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
    
    modal.innerHTML = `
        <div style="background: white; padding: 2rem; border-radius: 12px; width: 90%; max-width: 500px; max-height: 90vh; overflow-y: auto;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
                <h2 style="margin: 0; color: #333;">
                    <i class="fas fa-bullhorn"></i> نشر إعلان جديد
                </h2>
                <span onclick="closeMerchantAdModal()" style="font-size: 1.5rem; cursor: pointer; color: #666;">&times;</span>
            </div>
            
            <form id="merchantAdForm" onsubmit="postMerchantAd(event)">
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">عنوان المنتج *</label>
                    <input type="text" id="merchantAdTitle" required style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;" placeholder="مثال: ساعة ذكية Apple">
                </div>
                
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">السعر (ريال) *</label>
                    <input type="number" id="merchantAdPrice" required min="1" style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;" placeholder="مثال: 199">
                </div>
                
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">وصف المنتج *</label>
                    <textarea id="merchantAdDescription" rows="3" required style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;" placeholder="وصف مفصل عن المنتج..."></textarea>
                </div>
                
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">رقم التواصل *</label>
                    <input type="tel" id="merchantAdContact" required pattern="[0-9+]{8,}" style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;" placeholder="+96812345678">
                </div>
                
                <div style="margin-bottom: 1.5rem;">
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">رابط صورة المنتج *</label>
                    <input type="url" id="merchantAdImage" required style="width: 100%; padding: 0.8rem; border: 1px solid #ddd; border-radius: 8px;" placeholder="https://example.com/image.jpg">
                    <p style="color: #666; font-size: 0.9rem; margin-top: 0.5rem;">
                        <i class="fas fa-info-circle"></i> يمكنك رفع الصورة إلى <a href="https://imgbb.com/" target="_blank" style="color: #4361ee;">imgbb.com</a> للحصول على رابط مجاني
                    </p>
                </div>
                
                <div style="background: #fff8e1; padding: 1rem; border-radius: 8px; border-right: 4px solid #ffb300; margin-bottom: 1.5rem;">
                    <p style="margin: 0; color: #666; font-size: 0.9rem;">
                        <i class="fas fa-info-circle"></i> سيظهر إعلانك فوراً للجميع! عند الحذف، يحذف من الكل.
                    </p>
                </div>
                
                <button type="submit" style="background: linear-gradient(135deg, #4361ee, #3a0ca3); color: white; width: 100%; padding: 1rem; border-radius: 8px; border: none; font-weight: 600; cursor: pointer;">
                    <i class="fas fa-paper-plane"></i> نشر الإعلان
                </button>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
}

async function postMerchantAd(event) {
    event.preventDefault();
    
    const title = document.getElementById('merchantAdTitle').value.trim();
    const price = document.getElementById('merchantAdPrice').value;
    const description = document.getElementById('merchantAdDescription').value.trim();
    const contact = document.getElementById('merchantAdContact').value.trim();
    const imageUrl = document.getElementById('merchantAdImage').value.trim();
    
    if (!title || !price || !description || !contact || !imageUrl) {
        alert('⚠️ يرجى ملء جميع الحقول المطلوبة');
        return;
    }
    
    if (!imageUrl.startsWith('http')) {
        alert('⚠️ الرابط يجب أن يبدأ بـ http:// أو https://');
        return;
    }
    
    if (!confirm('هل تريد نشر هذا الإعلان؟')) return;
    
    const success = await addProductToSupabase(title, price, description, imageUrl, contact);
    
    if (success) {
        closeMerchantAdModal();
    }
}

function closeMerchantAdModal() {
    const modal = document.getElementById('merchantAdModal');
    if (modal) modal.remove();
}

// ========== Authentication Functions ==========
function openAuthModal() {
    document.getElementById('authModal').style.display = 'flex';
    document.getElementById('email').focus();
    
    // Reset to login mode
    const submitBtn = document.getElementById('submitBtn');
    if (submitBtn.textContent !== 'دخول') {
        switchAuthMode();
    }
}

function closeModal() {
    document.getElementById('authModal').style.display = 'none';
    document.getElementById('authForm').reset();
}

function closeDetailModal() {
    document.getElementById('productDetailModal').style.display = 'none';
}

function switchAuthMode() {
    const title = document.getElementById('modalTitle');
    const submitBtn = document.getElementById('submitBtn');
    const switchText = document.getElementById('switchText');
    const switchLink = document.getElementById('switchLink');
    const nameField = document.getElementById('nameField');
    
    if (submitBtn.textContent === 'دخول') {
        // Switch to register
        title.textContent = 'انشاء حساب جديد';
        submitBtn.textContent = 'تسجيل';
        switchText.textContent = 'لديك حساب بالفعل؟';
        switchLink.textContent = 'تسجيل الدخول';
        nameField.style.display = 'block';
    } else {
        // Switch to login
        title.textContent = 'تسجيل الدخول';
        submitBtn.textContent = 'دخول';
        switchText.textContent = 'ليس لديك حساب؟';
        switchLink.textContent = 'انشاء حساب جديد';
        nameField.style.display = 'none';
    }
}

async function handleAuth(event) {
    event.preventDefault();
    
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const name = document.getElementById('name')?.value.trim() || '';
    const isLoginMode = document.getElementById('submitBtn').textContent === 'دخول';
    
    // Admin login
    if (email === 'msdfrrt@gmail.com' && password === 'Shabib95873061@99') {
        currentUser = {
            name: 'Administrator',
            email: email,
            type: 'admin'
        };
        isAdminLoggedIn = true;
        
        localStorage.setItem('webaidea_currentUser', JSON.stringify(currentUser));
        
        // إضافة المستخدم إلى قائمة المستخدمين
        addUserToList(email, 'Administrator', 'admin');
        
        updateUI();
        closeModal();
        showNotification('🎉 مرحباً بك في لوحة الإدارة!', 'success');
        return;
    }
    
    if (isLoginMode) {
        // تسجيل الدخول للمستخدمين العاديين
        // البحث عن المستخدم في قائمة المستخدمين
        const existingUser = allUsers.find(u => u.email === email);
        
        if (existingUser) {
            currentUser = {
                name: existingUser.name,
                email: email,
                type: existingUser.type
            };
        } else {
            // إذا كان المستخدم غير موجود، إنشاء حساب جديد كمستخدم عادي
            currentUser = {
                name: email.split('@')[0],
                email: email,
                type: 'user'
            };
            
            // إضافة المستخدم إلى قائمة المستخدمين
            addUserToList(email, email.split('@')[0], 'user');
        }
        
        isAdminLoggedIn = false;
        
        localStorage.setItem('webaidea_currentUser', JSON.stringify(currentUser));
        
        updateUI();
        closeModal();
        showNotification(`🎉 مرحباً بعودتك ${currentUser.name}!`, 'success');
    } else {
        // إنشاء حساب جديد
        currentUser = {
            name: name || email.split('@')[0],
            email: email,
            type: 'user' // جميع المستخدمين الجدد يكونون مستخدمين عاديين
        };
        isAdminLoggedIn = false;
        
        localStorage.setItem('webaidea_currentUser', JSON.stringify(currentUser));
        
        // إضافة المستخدم إلى قائمة المستخدمين
        addUserToList(email, currentUser.name, 'user');
        
        updateUI();
        closeModal();
        showNotification(`🎉 تم إنشاء حسابك بنجاح ${currentUser.name}!`, 'success');
    }
}

// دالة إضافة مستخدم إلى القائمة
function addUserToList(email, name, type) {
    // التحقق من عدم وجود المستخدم مسبقاً
    if (allUsers.some(u => u.email === email)) {
        return;
    }
    
    allUsers.push({
        name: name,
        email: email,
        type: type,
        joinedDate: new Date().toISOString(),
        productCount: 0,
        status: 'نشط'
    });
    
    // حفظ التغييرات
    localStorage.setItem('webaidea_users', JSON.stringify(allUsers));
    
    // إذا كانت لوحة الإدارة مفتوحة، تحديث جدول المستخدمين
    if (document.getElementById('adminPanel').style.display === 'block') {
        displayUsersTable();
    }
}

// ========== Update UI ==========
function updateUI() {
    // Update navbar buttons
    const adminBtn = document.getElementById('adminDashboardBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const loginBtn = document.querySelector('.login-btn');
    
    if (currentUser) {
        // Hide login button
        if (loginBtn) loginBtn.style.display = 'none';
        
        // Show logout button
        if (logoutBtn) logoutBtn.style.display = 'flex';
        
        // Show admin button for admin only
        if (adminBtn) {
            if (isAdminLoggedIn && currentUser.type === 'admin') {
                adminBtn.style.display = 'flex';
            } else {
                adminBtn.style.display = 'none';
            }
        }
        
        // Show merchant post button
        if (currentUser.type === 'merchant' || currentUser.type === 'admin') {
            showMerchantPostButton();
        } else {
            // Remove post button if not merchant
            const postBtn = document.getElementById('merchantPostBtn');
            if (postBtn) postBtn.remove();
        }
        
    } else {
        // Show login button
        if (loginBtn) loginBtn.style.display = 'flex';
        
        // Hide admin and logout buttons
        if (adminBtn) adminBtn.style.display = 'none';
        if (logoutBtn) logoutBtn.style.display = 'none';
        
        // Remove merchant post button
        const postBtn = document.getElementById('merchantPostBtn');
        if (postBtn) postBtn.remove();
    }
}

// ========== Show Merchant Post Button ==========
function showMerchantPostButton() {
    // Remove old button
    const oldBtn = document.getElementById('merchantPostBtn');
    if (oldBtn) oldBtn.remove();
    
    // Create new button
    const postBtn = document.createElement('a');
    postBtn.id = 'merchantPostBtn';
    postBtn.className = 'btn btn-primary';
    postBtn.style.cssText = `
        position: fixed;
        bottom: 20px;
        left: 20px;
        z-index: 1000;
        padding: 12px 20px;
        border-radius: 25px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        display: flex;
        align-items: center;
        gap: 8px;
    `;
    postBtn.innerHTML = `<i class="fas fa-plus-circle"></i> نشر إعلان`;
    postBtn.href = 'javascript:void(0);';
    postBtn.onclick = openMerchantAdModal;
    
    document.body.appendChild(postBtn);
}

// ========== Logout User ==========
function logoutUser() {
    if (confirm('هل تريد تسجيل الخروج؟')) {
        currentUser = null;
        isAdminLoggedIn = false;
        
        localStorage.removeItem('webaidea_currentUser');
        
        updateUI();
        
        showNotification('✅ تم تسجيل الخروج بنجاح', 'success');
    }
}

// ========== Admin Functions ==========
function showAdminPanel() {
    if (!isAdminLoggedIn) {
        alert('❌ يجب أن تكون مديراً للدخول');
        return;
    }
    
    const adminPanel = document.getElementById('adminPanel');
    if (!adminPanel) return;
    
    adminPanel.style.display = 'block';
    
    // Hide main site sections
    const sectionsToHide = ['.main-image-section', '.hero', '.products-section', '.how-section', '.footer'];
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
    
    const createTableBtn = document.getElementById('createTableBtn');
    if (createTableBtn) createTableBtn.style.display = 'none';
    
    // تحميل بيانات الإدارة
    loadAdminData();
    setupAdminEventListeners();
    
    showNotification('🎉 مرحباً بك في لوحة الإدارة', 'success');
}

function showMainSite() {
    const adminPanel = document.getElementById('adminPanel');
    if (adminPanel) adminPanel.style.display = 'none';
    
    // Show main site sections
    const sectionsToShow = ['.main-image-section', '.hero', '.products-section', '.how-section', '.footer'];
    sectionsToShow.forEach(selector => {
        const element = document.querySelector(selector);
        if (element) element.style.display = '';
    });
    
    // Show original navbar
    const navbar = document.querySelector('.navbar');
    if (navbar) navbar.style.display = 'block';
    
    // إعادة إعداد مستمعي الأحداث للصفحة الرئيسية
    setupEventListeners();
    
    // إظهار أزرار النشر الثابتة
    if (currentUser && (currentUser.type === 'merchant' || currentUser.type === 'admin')) {
        const postBtn = document.getElementById('merchantPostBtn');
        if (postBtn) postBtn.style.display = 'flex';
    }
    
    // إعادة عرض زر إنشاء الجداول إذا لم يكن موجوداً
    checkTableExists().then(exists => {
        if (!exists) {
            addCreateTableButton();
        }
    });
}

async function loadAdminData() {
    try {
        // تحديث الإحصائيات
        updateAdminStats();
        
        // تحميل قائمة التجار
        await loadMerchants();
        
        // تحميل جدول المنتجات
        await loadAdminProducts();
        
        // تحميل قائمة المستخدمين
        await loadAllUsers();
        
        // تحميل المنتجات المميزة
        await loadFeaturedProducts();
        
        // إعداد مستمعي الأحداث
        setupAdminFormListeners();
        
        console.log('✅ تم تحميل بيانات الإدارة');
        
    } catch (error) {
        console.error('❌ خطأ في تحميل بيانات الإدارة:', error);
        showNotification('❌ فشل تحميل بيانات الإدارة', 'error');
    }
}

function updateAdminStats() {
    // تحديث إحصائيات المنتجات
    const totalProducts = adminProducts.length;
    const featuredProducts = adminProducts.filter(p => p.featured).length;
    const merchants = [...new Set(adminProducts.map(p => p.merchant_id))].filter(m => m);
    
    document.getElementById('totalProducts').textContent = totalProducts;
    document.getElementById('featuredProducts').textContent = featuredProducts;
    document.getElementById('totalMerchants').textContent = merchants.length;
    document.getElementById('pendingApproval').textContent = '0'; // يمكن تعديله حسب منطق الأعمال
}

async function loadAdminProducts() {
    try {
        const tableBody = document.getElementById('productsTableBody');
        if (!tableBody) return;
        
        tableBody.innerHTML = '';
        
        adminProducts.forEach(product => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>
                    <img src="${product.image_url || 'https://via.placeholder.com/50'}" 
                         style="width: 50px; height: 50px; object-fit: cover; border-radius: 5px;"
                         onerror="this.src='https://via.placeholder.com/50'">
                </td>
                <td>${product.title || 'بدون عنوان'}</td>
                <td>${product.price || 0} ريال</td>
                <td>${product.merchant_id || 'غير معروف'}</td>
                <td>
                    <span class="user-type-badge ${product.featured ? 'admin-badge' : 'user-badge'}" style="padding: 0.3rem 0.8rem; border-radius: 20px; font-size: 0.85rem;">
                        ${product.featured ? 'مميز' : 'عادي'}
                    </span>
                </td>
                <td>${product.created_at ? product.created_at.split('T')[0] : ''}</td>
                <td>
                    <div class="action-buttons">
                        <button class="action-btn btn-view" onclick="showProductDetail(${product.id})">
                            <i class="fas fa-eye"></i> عرض
                        </button>
                        <button class="action-btn btn-approve" onclick="toggleFeatured(${product.id})">
                            <i class="fas fa-crown"></i> ${product.featured ? 'إلغاء' : 'تمييز'}
                        </button>
                        <button class="action-btn btn-remove" onclick="deleteProduct(${product.id})">
                            <i class="fas fa-trash"></i> حذف
                        </button>
                    </div>
                </td>
            `;
            tableBody.appendChild(row);
        });
        
    } catch (error) {
        console.error('❌ خطأ في تحميل جدول المنتجات:', error);
    }
}

async function loadMerchants() {
    try {
        const merchants = [...new Set(adminProducts.map(p => p.merchant_id))].filter(m => m);
        const tableBody = document.getElementById('merchantsTableBody');
        const selectElement = document.getElementById('adminProductMerchant');
        
        if (!tableBody || !selectElement) return;
        
        // تحديث القائمة المنسدلة
        selectElement.innerHTML = '<option value="">اختر التاجر</option>';
        
        merchants.forEach(merchant => {
            if (merchant) {
                const option = document.createElement('option');
                option.value = merchant;
                option.textContent = merchant;
                selectElement.appendChild(option);
            }
        });
        
        // تحديث جدول التجار
        tableBody.innerHTML = '';
        
        merchants.forEach(merchant => {
            if (merchant) {
                const merchantProducts = adminProducts.filter(p => p.merchant_id === merchant);
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${merchant.split('@')[0]}</td>
                    <td>${merchant}</td>
                    <td>${merchantProducts.length}</td>
                    <td>
                        <span class="user-type-badge merchant-badge" style="padding: 0.3rem 0.8rem; border-radius: 20px; font-size: 0.85rem;">نشط</span>
                    </td>
                    <td>${merchantProducts[0]?.created_at ? merchantProducts[0].created_at.split('T')[0] : ''}</td>
                    <td>
                        <div class="action-buttons">
                            <button class="action-btn btn-view" onclick="viewMerchantProducts('${merchant}')">
                                <i class="fas fa-eye"></i> المنتجات
                            </button>
                        </div>
                    </td>
                `;
                tableBody.appendChild(row);
            }
        });
        
    } catch (error) {
        console.error('❌ خطأ في تحميل التجار:', error);
    }
}

async function loadFeaturedProducts() {
    try {
        const container = document.getElementById('featuredProductsContainer');
        if (!container) return;
        
        const featuredProducts = adminProducts.filter(p => p.featured);
        
        if (featuredProducts.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 3rem; color: #666;">
                    <i class="fas fa-crown" style="font-size: 3rem; margin-bottom: 1rem; color: #ccc;"></i>
                    <h3>لا توجد منتجات مميزة حالياً</h3>
                    <p>قم بتمييز بعض المنتجات من قسم إدارة المنتجات</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = '';
        featuredProducts.forEach(product => {
            const card = document.createElement('div');
            card.className = 'product-card';
            card.innerHTML = `
                <div class="special-badge"><i class="fas fa-crown"></i> مميز</div>
                <div class="product-image">
                    <img src="${product.image_url || 'https://via.placeholder.com/300x200'}" 
                         alt="${product.title}"
                         onerror="this.src='https://via.placeholder.com/300x200?text=Error+Loading'">
                </div>
                <div class="product-info">
                    <h3 class="product-title">${product.title}</h3>
                    <p class="product-description">${(product.description || '').substring(0, 60)}...</p>
                    <div class="product-meta">
                        <div class="product-price">${product.price} ريال</div>
                    </div>
                    <div class="action-buttons" style="margin-top: 1rem;">
                        <button class="view-btn" onclick="showProductDetail(${product.id})">
                            <i class="fas fa-eye"></i> عرض
                        </button>
                        <button class="action-btn btn-remove" onclick="toggleFeatured(${product.id})" style="width: 100%; margin-top: 0.5rem;">
                            <i class="fas fa-times"></i> إلغاء التمييز
                        </button>
                    </div>
                </div>
            `;
            container.appendChild(card);
        });
        
    } catch (error) {
        console.error('❌ خطأ في تحميل المنتجات المميزة:', error);
    }
}

// دالة عرض منتجات تاجر معين
function viewMerchantProducts(merchantEmail) {
    const merchantProducts = adminProducts.filter(p => p.merchant_id === merchantEmail);
    
    if (merchantProducts.length === 0) {
        showNotification('❌ لا توجد منتجات لهذا التاجر', 'warning');
        return;
    }
    
    // التحويل إلى علامة تبويب المنتجات وعرضها
    switchAdminTab('productsTab');
    
    // تصفية الجدول لعرض منتجات التاجر فقط
    setTimeout(() => {
        document.getElementById('searchProducts').value = merchantEmail.split('@')[0];
        filterProductsTable(merchantEmail.split('@')[0]);
    }, 100);
}

// دالة تصفية جدول المنتجات
function filterProductsTable(searchTerm) {
    const tableBody = document.getElementById('productsTableBody');
    if (!tableBody) return;
    
    const rows = tableBody.querySelectorAll('tr');
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        if (text.includes(searchTerm.toLowerCase()) || !searchTerm) {
            row.style.display = '';
        } else {
            row.style.display = 'none';
        }
    });
}

// دالة تبديل حالة التمييز
async function toggleFeatured(productId) {
    try {
        const product = adminProducts.find(p => p.id == productId);
        if (!product) return;
        
        const newFeaturedStatus = !product.featured;
        
        // تحديث في Supabase
        if (window.webaideaSupabase) {
            const { error } = await window.webaideaSupabase
                .from('products')
                .update({ featured: newFeaturedStatus })
                .eq('id', productId);
            
            if (error) throw error;
        }
        
        // تحديث محلياً
        product.featured = newFeaturedStatus;
        const mainProduct = products.find(p => p.id == productId);
        if (mainProduct) {
            mainProduct.featured = newFeaturedStatus;
        }
        
        // تحديث الواجهة
        updateAdminStats();
        await loadAdminProducts();
        await loadFeaturedProducts();
        renderProducts(); // تحديث العرض الرئيسي
        
        showNotification(`✅ تم ${newFeaturedStatus ? 'تمييز' : 'إلغاء تمييز'} المنتج`, 'success');
        
    } catch (error) {
        console.error('❌ خطأ في تغيير حالة التمييز:', error);
        showNotification('❌ فشل تغيير حالة المنتج', 'error');
    }
}

// دالة إعداد مستمعي الأحداث للإدارة
function setupAdminEventListeners() {
    // علامات التبويب
    document.querySelectorAll('.tab-link').forEach(tab => {
        tab.addEventListener('click', function() {
            const tabId = this.getAttribute('data-tab');
            switchAdminTab(tabId);
        });
    });
    
    // البحث في المنتجات
    const searchInput = document.getElementById('searchProducts');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            filterProductsTable(this.value);
        });
    }
    
    // السحب والإفلات للصور
    const uploadArea = document.querySelector('.upload-area');
    if (uploadArea) {
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = '#4361ee';
            uploadArea.style.background = 'rgba(67, 97, 238, 0.05)';
        });
        
        uploadArea.addEventListener('dragleave', () => {
            uploadArea.style.borderColor = 'var(--border-color)';
            uploadArea.style.background = 'var(--light-color)';
        });
        
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = 'var(--border-color)';
            uploadArea.style.background = 'var(--light-color)';
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                const input = document.getElementById('fileInput');
                input.files = files;
                handleImageUpload({ target: input });
            }
        });
    }
}

// دالة إعداد مستمعي نموذج الإدارة
function setupAdminFormListeners() {
    // نموذج إضافة منتج جديد
    const addProductForm = document.getElementById('adminAddProductForm');
    if (addProductForm) {
        addProductForm.addEventListener('submit', handleAdminAddProduct);
    }
}

// دالة تبديل علامات التبويب
function switchAdminTab(tabId) {
    // إزالة النشاط من جميع علامات التبويب
    document.querySelectorAll('.tab-link').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // إخفاء جميع محتويات علامات التبويب
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active-tab');
    });
    
    // إضافة النشاط إلى علامة التبويب المحددة
    const activeTab = document.querySelector(`[data-tab="${tabId}"]`);
    if (activeTab) {
        activeTab.classList.add('active');
    }
    
    // إظهار محتوى علامة التبويب المحددة
    const activeContent = document.getElementById(tabId);
    if (activeContent) {
        activeContent.classList.add('active-tab');
    }
}

// ========== إدارة الصور ==========
async function handleImageUpload(event) {
    const files = event.target.files;
    const maxSize = 5 * 1024 * 1024; // 5MB
    
    for (let file of files) {
        if (file.size > maxSize) {
            showNotification('❌ حجم الصورة أكبر من 5MB', 'error');
            continue;
        }
        
        if (!file.type.startsWith('image/')) {
            showNotification('❌ الملف ليس صورة', 'error');
            continue;
        }
        
        try {
            // ضغط الصورة
            const compressedFile = await compressImage(file);
            
            // تحويل إلى Base64
            const reader = new FileReader();
            reader.onload = (e) => {
                const base64Image = e.target.result;
                uploadedImages.push({
                    name: file.name,
                    size: file.size,
                    type: file.type,
                    base64: base64Image
                });
                
                // عرض المعاينة
                displayImagePreview();
            };
            reader.readAsDataURL(compressedFile);
            
        } catch (error) {
            console.error('❌ خطأ في معالجة الصورة:', error);
            showNotification('❌ فشل تحميل الصورة', 'error');
        }
    }
    
    // إعادة تعيين حقل الرفع
    event.target.value = '';
}

// دالة ضغط الصورة
async function compressImage(file) {
    return new Promise((resolve, reject) => {
        new Compressor(file, {
            quality: 0.8,
            maxWidth: 1200,
            maxHeight: 1200,
            success(result) {
                resolve(result);
            },
            error(err) {
                reject(err);
            }
        });
    });
}

// دالة عرض معاينة الصور
function displayImagePreview() {
    const previewGrid = document.getElementById('imagePreviewGrid');
    if (!previewGrid) return;
    
    previewGrid.innerHTML = '';
    
    uploadedImages.forEach((image, index) => {
        const previewItem = document.createElement('div');
        previewItem.className = 'preview-item';
        previewItem.innerHTML = `
            <img src="${image.base64}" alt="Preview ${index + 1}">
            <button class="remove-image" onclick="removeImage(${index})">
                <i class="fas fa-times"></i>
            </button>
        `;
        previewGrid.appendChild(previewItem);
    });
    
    // تحديث رابط الصورة التلقائي
    if (uploadedImages.length > 0) {
        const imageUrlInput = document.getElementById('adminProductImageUrl');
        if (imageUrlInput) {
            imageUrlInput.value = uploadedImages[0].base64;
        }
    }
}

// دالة إزالة صورة
function removeImage(index) {
    uploadedImages.splice(index, 1);
    displayImagePreview();
}

// دالة تحويل Base64 إلى URL يمكن استخدامه
async function uploadImageToServer(base64Image) {
    // في هذه النسخة المبسطة، نستخدم Base64 مباشرة
    // في إنتاج حقيقي، يجب رفع الصورة إلى سيرفر
    return base64Image;
}

// ========== معالجة نموذج إضافة المنتج في الإدارة ==========
async function handleAdminAddProduct(event) {
    event.preventDefault();
    
    const title = document.getElementById('adminProductTitle').value.trim();
    const price = document.getElementById('adminProductPrice').value;
    const description = document.getElementById('adminProductDescription').value.trim();
    const merchant = document.getElementById('adminProductMerchant').value;
    const contact = document.getElementById('adminProductContact').value.trim();
    const imageUrl = document.getElementById('adminProductImageUrl').value.trim();
    const featured = document.getElementById('adminProductFeatured').checked;
    
    if (!title || !price || !description || !merchant || !contact) {
        showNotification('❌ يرجى ملء جميع الحقول المطلوبة', 'error');
        return;
    }
    
    // تحديد رابط الصورة
    let finalImageUrl = imageUrl;
    if (uploadedImages.length > 0 && !imageUrl) {
        finalImageUrl = uploadedImages[0].base64;
    } else if (!imageUrl && uploadedImages.length === 0) {
        showNotification('❌ يرجى رفع صورة أو إدخال رابط صورة', 'error');
        return;
    }
    
    if (!confirm('هل تريد إضافة هذا المنتج؟')) return;
    
    // حفظ التاجر الحالي مؤقتاً
    const originalUser = currentUser;
    currentUser = { ...currentUser, email: merchant };
    
    const success = await addProductToSupabase(title, price, description, finalImageUrl, contact, featured);
    
    // استعادة التاجر الأصلي
    currentUser = originalUser;
    
    if (success) {
        resetAdminForm();
        showNotification('✅ تم إضافة المنتج بنجاح', 'success');
    }
}

// دالة إعادة تعيين نموذج الإدارة
function resetAdminForm() {
    document.getElementById('adminAddProductForm').reset();
    uploadedImages = [];
    displayImagePreview();
}

// دالة إعادة تعيين الإعدادات
function resetSettings() {
    document.getElementById('siteTitle').value = 'Webaidea';
    document.getElementById('siteDescription').value = 'منصة رائدة لتجارة إلكترونية آمنة ومنظمة';
    document.getElementById('maxFileSize').value = '5';
    document.getElementById('productsPerPage').value = '12';
    document.getElementById('adminEmail').value = 'msdfrrt@gmail.com';
    showNotification('✅ تم إعادة تعيين الإعدادات', 'success');
}

// دالة حفظ الإعدادات
function saveSettings() {
    const settings = {
        siteTitle: document.getElementById('siteTitle').value,
        siteDescription: document.getElementById('siteDescription').value,
        maxFileSize: document.getElementById('maxFileSize').value,
        productsPerPage: document.getElementById('productsPerPage').value,
        adminEmail: document.getElementById('adminEmail').value
    };
    
    localStorage.setItem('webaidea_settings', JSON.stringify(settings));
    showNotification('✅ تم حفظ الإعدادات بنجاح', 'success');
}

// ========== Helper Functions ==========
function redirectToInstagram() {
    window.open('https://www.instagram.com/webaidea?igsh=ajVyNm0yZHdlMnNi&utm_source=qr', '_blank');
}

function toggleMenu() {
    const navLinks = document.querySelector('.nav-links');
    navLinks.classList.toggle('show');
}

// ========== Notification System ==========
function showNotification(message, type = 'info') {
    // Remove existing notifications
    const existing = document.querySelectorAll('.notification');
    existing.forEach(n => n.remove());
    
    // Create notification
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 8px;
        color: white;
        font-weight: 600;
        z-index: 3000;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        animation: slideIn 0.3s ease-out;
        display: flex;
        align-items: center;
        gap: 10px;
        max-width: 400px;
    `;
    
    // Set color based on type
    if (type === 'success') {
        notification.style.background = '#4CAF50';
    } else if (type === 'warning') {
        notification.style.background = '#ff9800';
    } else if (type === 'error') {
        notification.style.background = '#f44336';
    } else {
        notification.style.background = '#2196F3';
    }
    
    // Add icon
    let icon = 'info-circle';
    if (type === 'success') icon = 'check-circle';
    if (type === 'warning') icon = 'exclamation-triangle';
    if (type === 'error') icon = 'times-circle';
    
    notification.innerHTML = `
        <i class="fas fa-${icon}" style="font-size: 1.2rem;"></i>
        <span>${message}</span>
    `;
    
    // Add to page
    document.body.appendChild(notification);
    
    // Add CSS animation if not exists
    if (!document.querySelector('#notification-styles')) {
        const style = document.createElement('style');
        style.id = 'notification-styles';
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOut {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(100%); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
    }
    
    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 3000);
}

// ========== Create Table Button ==========
function addCreateTableButton() {
    // إذا الزر موجود بالفعل، لا تنشئه ثانية
    if (document.getElementById('createTableBtn')) {
        document.getElementById('createTableBtn').style.display = 'flex';
        return;
    }
    
    const btn = document.createElement('button');
    btn.id = 'createTableBtn';
    btn.className = 'btn btn-secondary';
    btn.style.cssText = `
        position: fixed;
        bottom: 70px;
        left: 20px;
        z-index: 1000;
        padding: 10px 15px;
        border-radius: 25px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        display: flex;
        align-items: center;
        gap: 8px;
        background: #ff9800;
        color: white;
        border: none;
        cursor: pointer;
        font-size: 0.9rem;
    `;
    btn.innerHTML = `<i class="fas fa-database"></i> إنشاء الجداول`;
    btn.onclick = function() {
        createTableManually();
    };
    
    document.body.appendChild(btn);
    console.log('✅ تم إضافة زر إنشاء الجداول');
}

// ========== دالة إنشاء الجداول يدوياً ==========
function createTableManually() {
    const sqlCode = `-- SQL Code to create products table
CREATE TABLE IF NOT EXISTS products (
    id BIGSERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    price NUMERIC NOT NULL,
    description TEXT,
    image_url TEXT,
    merchant_id TEXT,
    contact TEXT,
    featured BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- Create policy for public access
DROP POLICY IF EXISTS "Enable public access" ON products;
CREATE POLICY "Enable public access" ON products
    FOR ALL USING (true)
    WITH CHECK (true);`;
    
    // فتح نافذة منبثقة لعرض الكود
    const modal = document.createElement('div');
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.8);
        z-index: 3000;
        display: flex;
        align-items: center;
        justify-content: center;
    `;
    
    modal.innerHTML = `
        <div style="background: white; padding: 2rem; border-radius: 12px; width: 90%; max-width: 600px; max-height: 80vh; overflow-y: auto;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                <h3 style="margin: 0; color: #333;">
                    <i class="fas fa-code"></i> كود SQL لإنشاء الجداول
                </h3>
                <span onclick="this.parentElement.parentElement.parentElement.remove()" 
                      style="font-size: 1.5rem; cursor: pointer; color: #666;">&times;</span>
            </div>
            
            <div style="background: #f5f5f5; padding: 1rem; border-radius: 8px; margin-bottom: 1rem;">
                <p style="color: #666; margin-bottom: 0.5rem;">
                    <i class="fas fa-info-circle"></i> اتبع هذه الخطوات:
                </p>
                <ol style="color: #333; margin-right: 1rem;">
                    <li>سجل دخول إلى <a href="https://app.supabase.com" target="_blank">Supabase Dashboard</a></li>
                    <li>اذهب إلى <strong>SQL Editor</strong></li>
                    <li>انسخ الكود أدناه والصقه في المحرر</li>
                    <li>اضغط على زر <strong>Run</strong></li>
                    <li>عد إلى الموقع وقم بتحديث الصفحة (F5)</li>
                </ol>
            </div>
            
            <textarea id="sqlCodeText" style="width: 100%; height: 200px; padding: 1rem; font-family: monospace; font-size: 0.9rem; border: 1px solid #ddd; border-radius: 8px; margin-bottom: 1rem;">${sqlCode}</textarea>
            
            <div style="display: flex; gap: 1rem; justify-content: center;">
                <button onclick="copySQLCode()" style="background: #4361ee; color: white; padding: 0.8rem 1.5rem; border-radius: 8px; border: none; cursor: pointer; display: flex; align-items: center; gap: 8px;">
                    <i class="fas fa-copy"></i> نسخ الكود
                </button>
                <button onclick="openSupabaseSQL()" style="background: #3a0ca3; color: white; padding: 0.8rem 1.5rem; border-radius: 8px; border: none; cursor: pointer; display: flex; align-items: center; gap: 8px;">
                    <i class="fas fa-external-link-alt"></i> فتح Supabase
                </button>
                <button onclick="this.parentElement.parentElement.parentElement.remove()" style="background: #666; color: white; padding: 0.8rem 1.5rem; border-radius: 8px; border: none; cursor: pointer;">
                    إغلاق
                </button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
}

// ========== دالة مساعدة لنسخ الكود ==========
function copySQLCode() {
    const textarea = document.getElementById('sqlCodeText');
    textarea.select();
    document.execCommand('copy');
    showNotification('📋 تم نسخ كود SQL إلى الحافظة', 'success');
}

// ========== دالة لفتح Supabase ==========
function openSupabaseSQL() {
    window.open('https://app.supabase.com/project/_/sql', '_blank');
}

// ========== دالة لاختبار الاتصال والوصول ==========
async function testDatabaseAccess() {
    try {
        console.log('🔍 اختبار الوصول إلى قاعدة البيانات...');
        
        if (!window.webaideaSupabase) {
            console.log('❌ Supabase غير متصل');
            return false;
        }
        
        // محاولة قراءة
        const { data: readData, error: readError } = await window.webaideaSupabase
            .from('products')
            .select('*')
            .limit(1);
        
        if (readError) {
            console.error('❌ خطأ في القراءة:', readError.message);
            return false;
        }
        
        console.log('✅ القراءة ناجحة:', readData);
        return true;
        
    } catch (error) {
        console.error('❌ فشل اختبار قاعدة البيانات:', error);
        return false;
    }
}

// ========== استدعاء الاختبار بعد التحميل ==========
window.addEventListener('load', () => {
    setTimeout(async () => {
        if (window.webaideaSupabase) {
            const accessOk = await testDatabaseAccess();
            if (!accessOk) {
                showNotification('⚠️ مشكلة في الوصول إلى قاعدة البيانات', 'warning');
                addCreateTableButton();
            }
        }
    }, 3000);
});

// ========== Success Message ==========
console.log('🎯 موقع ويب أيديا متصل بـ Supabase بنجاح!');
console.log('📊 قاعدة البيانات: https://teplbwwhawnirulmbpyd.supabase.co');
console.log('🔑 المفتاح: sb_publishable_pKHbbzYnwfAaoXDmDH_Ctg_iKTiP6zf');
console.log('👑 بيانات المدير: msdfrrt@gmail.com / Shabib95873061@99');
console.log('📋 كود SQL لإنشاء الجداول متاح عند الضغط على زر "إنشاء الجداول"');