// firebase-init.js
// يتم تحميل هذا الملف أولاً لتهيئة Firebase

(function() {
    'use strict';
    
    console.log('🚀 تهيئة Firebase...');
    
    // تأخير التحميل حتى تكون الصفحة جاهزة
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initFirebase);
    } else {
        initFirebase();
    }
    
    function initFirebase() {
        try {
            // إعدادات Firebase
            const firebaseConfig = {
                apiKey: "AIzaSyA6ZWgZplkSvwRFp8RSZymbsddqy7z370w",
                authDomain: "webaidea-2.firebaseapp.com",
                projectId: "webaidea-2",
                storageBucket: "webaidea-2.firebasestorage.app",
                messagingSenderId: "458079898672",
                appId: "1:458079898672:web:567f77a38500c2167571f5",
                measurementId: "G-ER4MEZ5K28"
            };
            
            // تهيئة Firebase
            if (typeof firebase !== 'undefined') {
                firebase.initializeApp(firebaseConfig);
                
                // إعدادات Firestore
                // استخدام الإعدادات الافتراضية بدون تعديل لتجنب تحذير override
                
                console.log('✅ Firebase initialized successfully!');
                
                // مراقبة حالة المصادقة
                firebase.auth().onAuthStateChanged(function(user) {
                    if (user) {
                        console.log('👤 User logged in:', user.email);
                        // سيتم التعامل مع المستخدم في السكربت الرئيسي
                    } else {
                        console.log('👋 No user logged in');
                    }
                });
                
                // يمكن إضافة مستخدم إداري فقط إذا كان هناك مدير مسجل دخولاً
                // تم تعطيل الإضافة التلقائية لتجنب أخطاء الصلاحيات
                
            } else {
                console.error('❌ Firebase SDK غير محمل!');
            }
            
        } catch (error) {
            console.error('❌ خطأ في تهيئة Firebase:', error);
        }
    }
    
    async function addDefaultAdminUser() {
        try {
            const adminEmail = 'msdfrrt@gmail.com';
            const snapshot = await firebase.firestore()
                .collection('users')
                .where('email', '==', adminEmail)
                .get();
            
            if (snapshot.empty) {
                await firebase.firestore().collection('users').add({
                    email: adminEmail,
                    name: 'مدير النظام',
                    type: 'admin',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    isActive: true
                });
                console.log('✅ تم إضافة المستخدم الإداري الافتراضي');
            }
            
        } catch (error) {
            console.warn('⚠️ لا يمكن إضافة المستخدم الإداري:', error);
        }
    }
    
    // دالة مساعدة لعرض الإشعارات
    window.showNotification = function(message, type = 'info') {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'error' ? '#dc3545' : type === 'success' ? '#28a745' : type === 'warning' ? '#ffc107' : '#17a2b8'};
            color: white;
            padding: 12px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 9999;
            display: flex;
            align-items: center;
            justify-content: space-between;
            min-width: 300px;
            max-width: 500px;
            animation: slideIn 0.3s ease-out;
        `;
        
        notification.innerHTML = `
            <span>${message}</span>
            <button onclick="this.parentElement.remove()" style="
                background: none;
                border: none;
                color: white;
                font-size: 1.2rem;
                cursor: pointer;
                padding: 0;
                margin-right: 10px;
            ">&times;</button>
        `;
        
        document.body.appendChild(notification);
        
        // إزالة الإشعار بعد 5 ثواني
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 5000);
    };
    
})();