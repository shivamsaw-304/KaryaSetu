from django.shortcuts import render
from datetime import datetime
from rest_framework.response import Response

from rest_framework.decorators import api_view


@api_view(['GET'])
def healthCheck(request):
    data = {
        "project": "KaryaSethu",
        "status": "Running",
        "message": "Backend is working successfully"
    }
    return Response(data)










































































# def wrap(fx):
#     def wrapper(*args,**kwargs):
#         print("Before transaction")
#         fx(*args,**kwargs)
#         print("After transaction")
#     return wrapper

# @wrap
# def home():
#     print("Transaction ....")

# @wrap
# def add(a,b):
#     print(a+b)

# home()
# add(3,5)



# def math(add, multi):

#     def arithmatic():
#         add()
#         print("addd")
#         multi()
#         print("multi")



#     return
    


# @math
# def random():
#     print("adsfasfs")



# random()