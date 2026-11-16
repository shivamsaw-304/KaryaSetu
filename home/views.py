from django.shortcuts import render
from datetime import datetime
from django.http import HttpResponse


def home(request):

    curr = datetime.now()



    return render(request,"home.html")

def dashBoard(request):

    return render(request ,"dashBoard.html")













































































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