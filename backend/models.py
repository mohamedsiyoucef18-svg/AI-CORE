from datetime import datetime
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash

db = SQLAlchemy()

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    role = db.Column(db.String(20), default='viewer') # admin, editor, viewer
    status = db.Column(db.String(20), default='pending') # active, pending, rejected
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {
            "id": self.id,
            "email": self.email,
            "name": self.name,
            "role": self.role,
            "status": self.status,
            "created_at": self.created_at.isoformat()
        }

class Product(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    price = db.Column(db.Float, nullable=False)
    processor = db.Column(db.String(100))
    ram = db.Column(db.String(100))
    storage = db.Column(db.String(100))
    specs = db.Column(db.Text)
    image = db.Column(db.Text) # Base64 string

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "price": self.price,
            "processor": self.processor,
            "ram": self.ram,
            "storage": self.storage,
            "specs": self.specs,
            "image": self.image
        }

class Order(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.String(20), unique=True, nullable=False) # e.g. ORD-1234
    customer_name = db.Column(db.String(100), nullable=False)
    phone = db.Column(db.String(20), nullable=False)
    wilaya = db.Column(db.String(100), nullable=False)
    commune = db.Column(db.String(100), nullable=False)
    quantity = db.Column(db.Integer, default=1)
    total_price = db.Column(db.Float, nullable=False)
    status = db.Column(db.String(20), default='pending') # pending, completed
    date = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationship
    product_id = db.Column(db.Integer, db.ForeignKey('product.id'), nullable=False)
    product = db.relationship('Product', backref=db.backref('orders', lazy=True))

    def to_dict(self):
        return {
            "orderId": self.order_id,
            "productId": self.product_id,
            "productName": self.product.name if self.product else "Deleted Product",
            "quantity": self.quantity,
            "customer": {
                "name": self.customer_name,
                "phone": self.phone,
                "wilaya": self.wilaya,
                "commune": self.commune
            },
            "totalPrice": self.total_price,
            "status": self.status,
            "date": self.date.isoformat()
        }
