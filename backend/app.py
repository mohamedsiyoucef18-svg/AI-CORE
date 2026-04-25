import os
import uuid
from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from models import db, User, Product, Order
from datetime import timedelta

app = Flask(__name__)

# Configuration
basedir = os.path.abspath(os.path.dirname(__file__))
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + os.path.join(basedir, 'database.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = 'super-secret-ai-tech-hub-key' # Change in production
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(days=1)

# Initialize Extensions
CORS(app)
db.init_app(app)
jwt = JWTManager(app)

# Helper: Check Role
def require_role(roles):
    def decorator(fn):
        @jwt_required()
        def wrapper(*args, **kwargs):
            current_user_email = get_jwt_identity()
            user = User.query.filter_by(email=current_user_email).first()
            if not user or user.role not in roles:
                return jsonify({"msg": "Forbidden: Insufficient permissions"}), 403
            return fn(*args, **kwargs)
        wrapper.__name__ = fn.__name__
        return wrapper
    return decorator

# ── AUTH ENDPOINTS ──────────────────────────────────────────────────────────

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({"success": False, "reason": "invalid"}), 401
    
    if user.status != 'active':
        return jsonify({"success": False, "reason": user.status}), 403

    access_token = create_access_token(identity=user.email)
    user_data = user.to_dict()
    
    return jsonify({
        "success": True,
        "token": access_token,
        "user": user_data
    })

@app.route('/api/auth/profile', methods=['GET'])
@jwt_required()
def get_profile():
    email = get_jwt_identity()
    user = User.query.filter_by(email=email).first()
    return jsonify(user.to_dict())

@app.route('/api/auth/switch-session', methods=['POST'])
@require_role(['admin'])
def switch_session():
    data = request.get_json()
    target_email = data.get('email')
    
    user = User.query.filter_by(email=target_email).first()
    if not user:
        return jsonify({"msg": "User not found"}), 404
        
    access_token = create_access_token(identity=user.email)
    return jsonify({
        "success": True,
        "token": access_token,
        "user": user.to_dict()
    })
@jwt_required()
def change_password():
    data = request.get_json()
    old_pwd = data.get('oldPassword')
    new_pwd = data.get('newPassword')
    
    email = get_jwt_identity()
    user = User.query.filter_by(email=email).first()
    
    if not user.check_password(old_pwd):
        return jsonify({"success": False, "msg": "Invalid current password"}), 400
    
    user.set_password(new_pwd)
    db.session.commit()
    return jsonify({"success": True})

# ── PRODUCT ENDPOINTS ────────────────────────────────────────────────────────

@app.route('/api/products', methods=['GET'])
def list_products():
    products = Product.query.all()
    return jsonify([p.to_dict() for p in products])

@app.route('/api/products/<int:id>', methods=['GET'])
def get_product(id):
    product = Product.query.get_or_404(id)
    return jsonify(product.to_dict())

@app.route('/api/products', methods=['POST'])
@require_role(['admin', 'editor'])
def create_product():
    data = request.get_json()
    new_p = Product(
        name=data['name'],
        price=data['price'],
        processor=data.get('processor'),
        ram=data.get('ram'),
        storage=data.get('storage'),
        specs=data.get('specs'),
        image=data.get('image')
    )
    db.session.add(new_p)
    db.session.commit()
    return jsonify(new_p.to_dict()), 201

@app.route('/api/products/<int:id>', methods=['PUT'])
@require_role(['admin', 'editor'])
def update_product(id):
    product = Product.query.get_or_404(id)
    data = request.get_json()
    
    product.name = data.get('name', product.name)
    product.price = data.get('price', product.price)
    product.processor = data.get('processor', product.processor)
    product.ram = data.get('ram', product.ram)
    product.storage = data.get('storage', product.storage)
    product.specs = data.get('specs', product.specs)
    product.image = data.get('image', product.image)
    
    db.session.commit()
    return jsonify(product.to_dict())

@app.route('/api/products/<int:id>', methods=['DELETE'])
@require_role(['admin'])
def delete_product(id):
    product = Product.query.get_or_404(id)
    db.session.delete(product)
    db.session.commit()
    return jsonify({"msg": "Product deleted"})

# ── ORDER ENDPOINTS ──────────────────────────────────────────────────────────

@app.route('/api/orders', methods=['POST'])
def submit_order():
    data = request.get_json()
    # Check if product exists (frontend sends p1, p2, etc - we should handle int IDs now)
    # But for backward compatibility during migration, we might need a mapping or just fix checkout.html
    prod_id_raw = data.get('productId')
    if isinstance(prod_id_raw, str) and prod_id_raw.startswith('p'):
        p_id = int(prod_id_raw[1:])
    else:
        p_id = int(prod_id_raw)

    provided_order_id = data.get('orderId')
    if not provided_order_id:
        provided_order_id = 'ORD-' + str(uuid.uuid4())[:8].upper()

    new_order = Order(
        order_id=provided_order_id,
        customer_name=data['customer']['name'],
        phone=data['customer']['phone'],
        wilaya=data['customer']['wilaya'],
        commune=data['customer']['commune'],
        product_id=p_id,
        quantity=int(data.get('quantity', 1)),
        total_price=float(data.get('totalPrice'))
    )
    db.session.add(new_order)
    db.session.commit()
    return jsonify(new_order.to_dict()), 201

@app.route('/api/orders', methods=['GET'])
@require_role(['admin', 'editor', 'viewer'])
def list_orders():
    orders = Order.query.order_by(Order.date.desc()).all()
    return jsonify([o.to_dict() for o in orders])

@app.route('/api/orders/<string:order_id>', methods=['PATCH'])
@require_role(['admin', 'editor'])
def update_order_status(order_id):
    order = Order.query.filter_by(order_id=order_id).first_or_404()
    data = request.get_json()
    order.status = data.get('status', order.status)
    db.session.commit()
    return jsonify(order.to_dict())

@app.route('/api/orders/<string:order_id>', methods=['DELETE'])
@require_role(['admin'])
def delete_order(order_id):
    order = Order.query.filter_by(order_id=order_id).first_or_404()
    db.session.delete(order)
    db.session.commit()
    return jsonify({"msg": "Order deleted"})

# ── USER MANAGEMENT ──────────────────────────────────────────────────────────

@app.route('/api/users', methods=['GET'])
@require_role(['admin'])
def list_users():
    users = User.query.all()
    return jsonify([u.to_dict() for u in users])

@app.route('/api/users/requests', methods=['POST'])
def request_user():
    data = request.get_json()
    if User.query.filter_by(email=data['email']).first():
        return jsonify({"success": False, "reason": "exists"}), 400
    
    new_u = User(
        email=data['email'],
        name=data.get('name', data['email'].split('@')[0]),
        role=data.get('role', 'viewer'),
        status='pending'
    )
    new_u.set_password(data['password'])
    db.session.add(new_u)
    db.session.commit()
    return jsonify({"success": True}), 201

@app.route('/api/users/<int:id>/status', methods=['PATCH'])
@require_role(['admin'])
def update_user_status(id):
    user = User.query.get_or_404(id)
    data = request.get_json()
    user.status = data.get('status', user.status)
    db.session.commit()
    return jsonify(user.to_dict())

@app.route('/api/users/<int:id>', methods=['DELETE'])
@require_role(['admin'])
def delete_user(id):
    user = User.query.get_or_404(id)
    db.session.delete(user)
    db.session.commit()
    return jsonify({"msg": "User deleted"})

# ── SEEDING & SETUP ──────────────────────────────────────────────────────────

@app.cli.command("seed")
def seed_db():
    print("Seeding database...")
    db.create_all()
    
    # Initial Admin
    if not User.query.filter_by(email='admin@site.com').first():
        u = User(email='admin@site.com', name='Admin User', role='admin', status='active')
        u.set_password('password123')
        db.session.add(u)
    
    if not User.query.filter_by(email='editor@site.com').first():
        u = User(email='editor@site.com', name='Editor User', role='editor', status='active')
        u.set_password('password123')
        db.session.add(u)

    if not User.query.filter_by(email='viewer@site.com').first():
        u = User(email='viewer@site.com', name='Viewer User', role='viewer', status='active')
        u.set_password('password123')
        db.session.add(u)

    # Initial Products
    from data_seed import initial_products
    for p_data in initial_products:
        if not Product.query.filter_by(name=p_data['name']).first():
            p = Product(
                name=p_data['name'],
                price=p_data['price'],
                processor=p_data['processor'],
                ram=p_data['ram'],
                storage=p_data['storage'],
                specs=p_data['specs'],
                image=p_data['image']
            )
            db.session.add(p)
    
    db.session.commit()
    print("Database seeded!")

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(debug=True, port=5000)
